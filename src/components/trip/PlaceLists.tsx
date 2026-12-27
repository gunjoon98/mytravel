"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PlaceListSheet } from "./PlaceListSheet";
import { addPlaceList, newId, usePlaceLists } from "./store";
import { listColor, nextListColor } from "./types";

/** 메인 화면의 장소 리스트 구역 */
export function PlaceLists() {
  const lists = usePlaceLists();
  const router = useRouter();
  const [creating, setCreating] = useState(false);

  function create(name: string) {
    const id = newId();
    addPlaceList({ id, name, color: nextListColor(lists ?? []), places: [] });
    router.push(`/list/${id}`);
  }

  return (
    <section className="mt-10">
      <h2 className="text-lg font-bold">
        우리의 <span className="text-brand">장소 리스트</span>
      </h2>
      {lists?.length === 0 && (
        <p className="mt-2 text-sm text-muted">가고 싶은 곳을 모아 두면 여행 지도에서 함께 볼 수 있어요.</p>
      )}
      {lists !== null && lists.length > 0 && (
        <ul className="mt-4 flex flex-col gap-3">
          {lists.map((list) => (
            <li key={list.id}>
              <Link
                href={`/list/${list.id}`}
                className="block rounded-lg border border-line bg-white px-4 py-3 shadow-[0_2px_8px_rgb(0_0_0/0.05)] active:bg-wash"
              >
                <span className="flex items-center gap-2">
                  <span aria-hidden style={{ background: listColor(list) }} className="size-3 shrink-0 rounded-full" />
                  <span className="min-w-0 flex-1 truncate font-bold">{list.name}</span>
                  <span className="tabular shrink-0 text-sm text-body">{list.places.length}곳</span>
                </span>
                <span className="mt-1 block truncate text-sm text-muted">
                  {list.places.length === 0 ? "아직 넣은 장소가 없어요" : list.places.map((p) => p.name).join(", ")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        disabled={lists === null}
        onClick={() => setCreating(true)}
        className="mt-4 flex h-12 w-full items-center justify-center rounded-lg border border-dashed border-brand/40 text-sm font-medium text-brand active:bg-brand-soft"
      >
        + 장소 리스트 추가
      </button>

      {creating && <PlaceListSheet onSave={create} onClose={() => setCreating(false)} />}
    </section>
  );
}
