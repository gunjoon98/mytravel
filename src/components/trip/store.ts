"use client";

import { useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import type { PlaceList, Trip } from "./types";

const MAX_ATTEMPTS = 5;
const COLUMNS = "id, data, version";

type Row<T> = { id: string; data: T; version: number };

/** load: 불러오기 실패, save: 저장 실패, denied: 권한 없음, gone: 다른 사람이 이미 삭제함 */
export type Problem = "load" | "save" | "denied" | "gone";

class StoreError extends Error {
  constructor(readonly problem: "denied" | "gone") {
    super(problem);
  }
}

/** apply는 화면에 미리 보여 줄 결과, run은 서버에 저장하는 작업 */
type Op<T> = { apply: (items: T[]) => T[]; run: () => Promise<void> };

export function newId(): string {
  // crypto.randomUUID는 http(휴대폰에서 PC IP로 접속) 환경에서 없을 수 있음
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function check(error: { code?: string; message: string } | null) {
  if (!error) return;
  // 42501: RLS나 테이블 권한에 막힘, PGRST301~303: 로그인 토큰 문제
  if (error.code === "42501" || error.code?.startsWith("PGRST30")) throw new StoreError("denied");
  throw new Error(error.message);
}

/**
 * 테이블 하나를 친구들과 공유하는 목록으로 다룸.
 * 화면 = 서버에서 확인한 rows + 아직 저장 중인 pending
 */
function createStore<T extends { id: string }>(table: "trips" | "place_lists") {
  let rows: Row<T>[] | null = null;
  let pending: Op<T>[] = [];
  let failed: Op<T>[] = [];
  let view: T[] | null = null;
  let problem: Problem | null = null;
  let queue: Promise<void> = Promise.resolve();
  let refreshQueued = false;
  const listeners = new Set<() => void>();
  let subscribers = 0;

  const from = () => createClient().from(table);

  function emit() {
    view = rows && pending.reduce((items, op) => op.apply(items), rows.map((r) => r.data));
    listeners.forEach((l) => l());
  }

  async function load() {
    const { data, error } = await from().select(COLUMNS).order("created_at").order("id");
    check(error);
    if (data!.length === 0) {
      // 권한이 없어도 RLS는 오류 대신 빈 목록을 주므로 구분해야 함
      const { data: isMember, error: memberError } = await createClient().rpc("is_member");
      check(memberError);
      if (!isMember) {
        rows = null;
        throw new StoreError("denied");
      }
    }
    rows = data as Row<T>[];
  }

  /** 저장과 새로고침을 차례로 실행해 서로 덮어쓰지 않게 함 */
  function enqueue(task: () => Promise<void>) {
    queue = queue.then(task).then(emit);
  }

  function refresh() {
    if (refreshQueued) return;
    refreshQueued = true;
    enqueue(async () => {
      refreshQueued = false;
      try {
        await load();
        if (problem === "load" || problem === "denied") problem = null;
      } catch (e) {
        // 저장 실패 안내는 다시 시도할 때까지 남겨 둠
        if (e instanceof StoreError) problem = e.problem;
        else problem ??= "load";
      }
    });
  }

  function submit(op: Op<T>) {
    pending = [...pending, op];
    emit();
    enqueue(async () => {
      try {
        if (rows === null) await load();
        await op.run();
      } catch (e) {
        if (e instanceof StoreError) {
          problem = e.problem;
        } else {
          problem = "save";
          failed.push(op);
        }
      } finally {
        pending = pending.filter((p) => p !== op);
      }
    });
  }

  function putRow(row: Row<T>) {
    rows = rows!.some((r) => r.id === row.id) ? rows!.map((r) => (r.id === row.id ? row : r)) : [...rows!, row];
  }

  async function fetchRow(id: string): Promise<Row<T> | null> {
    const { data, error } = await from().select(COLUMNS).eq("id", id).maybeSingle();
    check(error);
    return data as Row<T> | null;
  }

  function add(item: T) {
    submit({
      // 다시 시도할 때 이미 저장되어 있던 항목이 두 번 보이지 않게 함
      apply: (items) => (items.some((t) => t.id === item.id) ? items : [...items, item]),
      run: async () => {
        const { data, error } = await from().insert({ id: item.id, data: item }).select(COLUMNS).single();
        // 응답만 놓친 저장을 다시 시도하면 중복 키(23505)가 남
        if (error?.code === "23505") {
          const row = await fetchRow(item.id);
          if (row) return putRow(row);
        }
        check(error);
        putRow(data as Row<T>);
      },
    });
  }

  /** 충돌하면 최신 내용에 다시 적용하므로 fn은 여러 번 실행해도 결과가 같아야 함 */
  function update(id: string, fn: (item: T) => T) {
    submit({
      apply: (items) => items.map((t) => (t.id === id ? fn(t) : t)),
      run: async () => {
        let row = rows!.find((r) => r.id === id) ?? null;
        for (let i = 0; i < MAX_ATTEMPTS; i++) {
          row ??= await fetchRow(id);
          if (!row) {
            rows = rows!.filter((r) => r.id !== id);
            throw new StoreError("gone");
          }
          const { data, error } = await from()
            .update({ data: fn(row.data) })
            .eq("id", id)
            .eq("version", row.version)
            .select(COLUMNS)
            .maybeSingle();
          check(error);
          if (data) return putRow(data as Row<T>);
          row = null; // 그사이 다른 사람이 저장함
        }
        throw new Error("conflict");
      },
    });
  }

  function remove(id: string) {
    submit({
      apply: (items) => items.filter((t) => t.id !== id),
      run: async () => {
        const { error } = await from().delete().eq("id", id);
        check(error);
        rows = rows!.filter((r) => r.id !== id);
      },
    });
  }

  function watch(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  function onVisible() {
    if (document.visibilityState === "visible") refresh();
  }

  function subscribe(listener: () => void) {
    const unwatch = watch(listener);
    if (subscribers++ === 0) {
      refresh();
      window.addEventListener("focus", onVisible);
      document.addEventListener("visibilitychange", onVisible);
    }
    return () => {
      unwatch();
      if (--subscribers === 0) {
        window.removeEventListener("focus", onVisible);
        document.removeEventListener("visibilitychange", onVisible);
      }
    };
  }

  return {
    subscribe,
    /** 데이터를 불러오지 않고 상태 변화만 지켜봄 */
    watch,
    getSnapshot: () => view,
    getProblem: () => problem,
    add,
    update,
    remove,
    retry() {
      const ops = failed;
      failed = [];
      problem = null;
      ops.forEach(submit);
      refresh();
      emit();
    },
    dismiss() {
      failed = [];
      problem = null;
      emit();
    },
  };
}

const trips = createStore<Trip>("trips");
const placeLists = createStore<PlaceList>("place_lists");
const stores = [trips, placeLists];

/** 서버에서 불러오기 전에는 null */
export function useTrips(): Trip[] | null {
  return useSyncExternalStore(trips.subscribe, trips.getSnapshot, () => null);
}

/** 서버에서 불러오기 전에는 null */
export function usePlaceLists(): PlaceList[] | null {
  return useSyncExternalStore(placeLists.subscribe, placeLists.getSnapshot, () => null);
}

function watchAll(listener: () => void) {
  const stops = stores.map((s) => s.watch(listener));
  return () => stops.forEach((stop) => stop());
}

const PRIORITY: Problem[] = ["denied", "save", "gone", "load"];
function currentProblem(): Problem | null {
  const found = stores.map((s) => s.getProblem());
  return PRIORITY.find((p) => found.includes(p)) ?? null;
}

export function useProblem(): Problem | null {
  return useSyncExternalStore(watchAll, currentProblem, () => null);
}

export function retryAll() {
  stores.filter((s) => s.getProblem()).forEach((s) => s.retry());
}

export function dismissAll() {
  stores.forEach((s) => s.dismiss());
}

export const { add: addTrip, update: updateTrip, remove: removeTrip } = trips;
export const { add: addPlaceList, update: updatePlaceList, remove: removePlaceList } = placeLists;
