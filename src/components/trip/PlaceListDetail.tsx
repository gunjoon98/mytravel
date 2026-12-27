"use client";

import dynamic from "next/dynamic";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { PlaceListSheet } from "./PlaceListSheet";
import { BookingBadge, BookingFilter } from "./Booking";
import { PlaceEditSheet } from "./PlaceEditSheet";
import { PlaceSearch } from "./PlaceSearch";
import { removePlaceList, updatePlaceList, usePlaceLists } from "./store";
import type { DayGroup } from "./TripMap";
import type { Place, PlaceList } from "./types";
import { DetailHeader, IconButton, NotFound, PencilIcon, Sheet, primaryButton, stroke } from "./ui";

// Leaflet은 불러올 때 window를 읽으므로 브라우저에서만 렌더
const TripMap = dynamic(() => import("./TripMap"), { ssr: false });
const NO_DAYS: DayGroup[] = [];

export function PlaceListDetail() {
  const { id } = useParams<{ id: string }>();
  const lists = usePlaceLists();
  if (lists === null) return null;

  const list = lists.find((l) => l.id === id);
  if (!list) {
    return <NotFound title="장소 리스트를 찾을 수 없어요" detail="나 또는 친구가 삭제한 리스트입니다." />;
  }
  return <Detail list={list} />;
}

function Detail({ list }: { list: PlaceList }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editingPlace, setEditingPlace] = useState<Place | null>(null);
  const [bookingOnly, setBookingOnly] = useState(false);
  const shown = useMemo(() => [list], [list]);
  const addedIds = useMemo(() => new Set(list.places.map((p) => p.id)), [list.places]);

  function add(place: Place) {
    updatePlaceList(list.id, (l) =>
      l.places.some((p) => p.id === place.id) ? l : { ...l, places: [...l.places, place] },
    );
  }

  return (
    <>
      <DetailHeader title={list.name} editLabel="리스트 이름 수정" onEdit={() => setEditing(true)} />

      <div className="isolate h-64 bg-wash">
        <TripMap groups={NO_DAYS} lists={shown} bookingOnly={bookingOnly} />
      </div>

      <main className="relative z-10 -mt-4 flex-1 rounded-t-2xl bg-white px-5 pt-6 pb-12">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold">
            장소 <span className="tabular text-brand">{list.places.length}</span>
          </h2>
          <BookingFilter
            count={list.places.filter((p) => p.booking === "needed").length}
            on={bookingOnly}
            onChange={setBookingOnly}
          />
        </div>
        {list.places.length === 0 ? (
          <p className="mt-2 text-sm text-muted">가고 싶은 곳을 검색해서 넣어 보세요.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {list.places.map((p) => (
              <li key={p.id} className="flex items-center gap-2 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-medium">{p.name}</p>
                    <BookingBadge value={p.booking} />
                  </div>
                  <p className="truncate text-sm text-muted">
                    {p.category} · {p.address}
                  </p>
                </div>
                <IconButton label={`${p.name} 수정`} onClick={() => setEditingPlace(p)}>
                  <PencilIcon className="text-muted" />
                </IconButton>
                <IconButton
                  label={`${p.name} 삭제`}
                  onClick={() =>
                    updatePlaceList(list.id, (l) => ({ ...l, places: l.places.filter((x) => x.id !== p.id) }))
                  }
                >
                  <svg viewBox="0 0 24 24" className="size-5 text-muted" {...stroke}>
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </IconButton>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="mt-4 flex h-12 w-full items-center justify-center rounded-lg border border-dashed border-brand/40 text-sm font-medium text-brand active:bg-brand-soft"
        >
          + 장소 추가
        </button>
      </main>

      {adding && (
        <Sheet
          title="장소 추가"
          onClose={() => setAdding(false)}
          footer={
            <button type="button" onClick={() => setAdding(false)} className={primaryButton}>
              완료
            </button>
          }
        >
          <PlaceSearch onPick={add} addedIds={addedIds} />
        </Sheet>
      )}

      {editingPlace && (
        <PlaceEditSheet
          place={editingPlace}
          onSave={(value) => {
            updatePlaceList(list.id, (l) => ({
              ...l,
              places: l.places.map((p) => (p.id === editingPlace.id ? { ...p, ...value } : p)),
            }));
            setEditingPlace(null);
          }}
          onClose={() => setEditingPlace(null)}
        />
      )}

      {editing && (
        <PlaceListSheet
          list={list}
          onSave={(name) => {
            updatePlaceList(list.id, (l) => ({ ...l, name }));
            setEditing(false);
          }}
          onDelete={() => {
            removePlaceList(list.id);
            router.replace("/");
          }}
          onClose={() => setEditing(false)}
        />
      )}
    </>
  );
}
