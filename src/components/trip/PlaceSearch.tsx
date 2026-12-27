"use client";

import { useState } from "react";
import type { Place } from "./types";

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; query: string; places: Place[] }
  | { kind: "error"; message: string };

export function PlaceSearch({
  onPick,
  addedIds,
}: {
  onPick: (place: Place) => void;
  /** 이미 넣어서 다시 고를 수 없는 장소 */
  addedIds?: ReadonlySet<string>;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  async function search(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (q.length < 2 || status.kind === "loading") return;
    setStatus({ kind: "loading" });
    try {
      const res = await fetch(`/api/places?q=${encodeURIComponent(q)}`);
      if (res.status === 401) {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- 전체 새로고침으로 메모리를 비움
        window.location.assign("/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setStatus({ kind: "error", message: data.error ?? "검색하지 못했습니다." });
        return;
      }
      setStatus({ kind: "done", query: q, places: data.places });
    } catch {
      setStatus({ kind: "error", message: "인터넷 연결을 확인한 뒤 다시 검색하세요." });
    }
  }

  return (
    <div className="flex min-h-[60dvh] flex-col">
      <form onSubmit={search} className="flex gap-2">
        <input
          type="search"
          aria-label="장소 이름 또는 주소"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="장소 이름 또는 주소"
          enterKeyHint="search"
          className="h-12 min-w-0 flex-1 rounded-lg border border-line px-4 outline-none placeholder:text-muted focus:border-brand"
        />
        <button
          type="submit"
          disabled={query.trim().length < 2 || status.kind === "loading"}
          className="h-12 shrink-0 rounded-lg bg-brand px-4 font-medium text-white active:bg-brand-deep disabled:bg-disabled"
        >
          {status.kind === "loading" ? "검색 중" : "검색"}
        </button>
      </form>

      <div aria-live="polite" className="mt-3 flex-1">
        {status.kind === "idle" && (
          <p className="py-3 text-sm leading-relaxed text-muted">
            장소 이름이나 &lsquo;아사쿠사 라멘&rsquo;처럼 지역과 음식을 함께 검색하세요. 구글 지도에서 복사한 일본 주소를
            붙여넣어도 됩니다.
          </p>
        )}
        {status.kind === "error" && (
          <p role="alert" className="py-3 text-sm font-medium text-danger">
            {status.message}
          </p>
        )}
        {status.kind === "done" && status.places.length === 0 && (
          <p className="py-3 text-sm font-medium">&lsquo;{status.query}&rsquo; 검색 결과가 없습니다.</p>
        )}
        {status.kind === "done" && status.places.length > 0 && (
          <ul className="divide-y divide-line">
            {status.places.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  aria-disabled={addedIds?.has(p.id)}
                  onClick={() => !addedIds?.has(p.id) && onPick(p)}
                  className="flex w-full flex-col gap-0.5 py-3 text-left active:bg-wash aria-disabled:active:bg-transparent"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{p.name}</span>
                    {addedIds?.has(p.id) ? (
                      <span className="shrink-0 text-xs font-bold text-muted">추가됨</span>
                    ) : (
                      <span className="shrink-0 text-xs text-brand">{p.category}</span>
                    )}
                  </span>
                  <span className="line-clamp-1 text-sm text-muted">{p.address}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {status.kind === "done" && <NameHelp query={status.query} />}
      </div>

      <p className="pt-4 text-xs text-muted">
        검색 데이터 ©{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
        >
          OpenStreetMap
        </a>{" "}
        기여자, 주소{" "}
        <a
          href="https://maps.gsi.go.jp/"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
        >
          일본 국토지리원
        </a>
      </p>
    </div>
  );
}

/** 무료 지도 데이터에는 한국어 가게 이름이 드물어, 주소나 현지 이름을 찾는 길을 알려줌 */
function NameHelp({ query }: { query: string }) {
  return (
    <div className="mt-3 rounded-lg bg-wash px-4 py-3 text-sm leading-relaxed text-body">
      <p className="font-medium text-ink">찾는 곳이 없나요?</p>
      <p>구글 지도에서 주소를 복사해 우편번호(〒)까지 붙여넣어 보세요. 이름은 나중에 바꿀 수 있어요.</p>
      <p className="mt-1">가게는 일본어나 영어 이름으로 검색해 보세요. 예: 조우몬 → jomon roppongi</p>
      <a
        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`}
        target="_blank"
        rel="noreferrer"
        className="mt-1 inline-flex min-h-11 items-center font-medium text-brand underline underline-offset-4"
      >
        구글 지도에서 찾기
      </a>
    </div>
  );
}
