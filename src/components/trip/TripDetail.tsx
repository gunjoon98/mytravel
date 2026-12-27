"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { WEEKDAYS, addDays, formatNights, formatRange, weekday } from "./dates";
import { BookingBadge, BookingFilter } from "./Booking";
import { EntrySheet } from "./EntrySheet";
import { newId, removeTrip, updateTrip, usePlaceLists, useTrips } from "./store";
import { TripSheet } from "./TripSheet";
import {
  dayColor,
  formatDuration,
  listColor,
  slotTime,
  tripDays,
  type Entry,
  type Place,
  type PlaceList,
  type Trip,
} from "./types";
import { DetailHeader, NightsBadge, NotFound } from "./ui";

// Leaflet은 불러올 때 window를 읽으므로 브라우저에서만 렌더
const TripMap = dynamic(() => import("./TripMap"), { ssr: false });

export function TripDetail() {
  const { id } = useParams<{ id: string }>();
  const trips = useTrips();
  if (trips === null) return null;

  const trip = trips.find((t) => t.id === id);
  if (!trip) {
    return <NotFound title="일정을 찾을 수 없어요" detail="나 또는 친구가 삭제한 일정입니다." />;
  }
  return <Detail trip={trip} />;
}

function Detail({ trip }: { trip: Trip }) {
  const router = useRouter();
  const [picked, setPicked] = useState<number | null>(null); // null = 전체
  const [editingTrip, setEditingTrip] = useState(false);
  // place는 지도의 장소 리스트에서 고른 경우에만 있음
  const [editing, setEditing] = useState<{ day: number; entry?: Entry; place?: Place } | null>(null);
  const [bookingOnly, setBookingOnly] = useState(false);
  const allLists = usePlaceLists();
  const { plan, dayCount, listIds } = trip;

  // 기간을 줄여 없어진 날을 보고 있었다면 전체로
  const focus = picked !== null && picked <= trip.dayCount ? picked : null;
  // 리스트를 켜고 끌 때 일정 핀을 다시 그리지 않도록 일정에만 의존
  const groups = useMemo(
    () =>
      Array.from({ length: dayCount }, (_, i) => i + 1)
        .filter((d) => focus === null || d === focus)
        .map((day) => ({ day, entries: plan[day] ?? [] })),
    [plan, dayCount, focus],
  );
  const shownLists = useMemo(
    () => (allLists ?? []).filter((l) => listIds?.includes(l.id)),
    [allLists, listIds],
  );

  // 지금 지도에 있는 핀 중 예약이 필요한 수
  const neededCount = [...groups.flatMap((g) => g.entries), ...shownLists.flatMap((l) => l.places)].filter(
    (x) => x.booking === "needed",
  ).length;

  function toggleList(id: string) {
    // 저장을 다시 시도해도 뒤집히지 않도록 켤지 끌지를 먼저 정함
    const on = !listIds?.includes(id);
    updateTrip(trip.id, (t) => {
      const others = (t.listIds ?? []).filter((x) => x !== id);
      return { ...t, listIds: on ? [...others, id] : others };
    });
  }

  function saveDay(day: number, fn: (list: Entry[]) => Entry[]) {
    updateTrip(trip.id, (t) => ({
      ...t,
      plan: { ...t.plan, [day]: fn(t.plan[day] ?? []).sort((a, b) => a.start - b.start) },
    }));
    setEditing(null);
  }

  return (
    <>
      <DetailHeader title={trip.title} editLabel="여행 이름과 날짜 수정" onEdit={() => setEditingTrip(true)} />

      <div className="isolate h-64 bg-wash">
        <TripMap
          groups={groups}
          lists={shownLists}
          bookingOnly={bookingOnly}
          onAddPlace={(place) => setEditing({ day: focus ?? 1, place })}
        />
      </div>

      <main className="relative z-10 -mt-4 flex-1 rounded-t-2xl bg-white pb-12">
        <div className="flex items-center gap-2 px-5 pt-6">
          <p className="tabular font-medium">
            {trip.start ? formatRange(trip.start, trip.dayCount) : "날짜 미정"}
          </p>
          <NightsBadge>{formatNights(trip.dayCount)}</NightsBadge>
        </div>

        <div role="group" aria-label="볼 날짜" className="mt-4 flex gap-2 overflow-x-auto px-5 pb-5">
          {[null, ...tripDays(trip)].map((d) => (
            <button
              key={d ?? "all"}
              type="button"
              aria-pressed={focus === d}
              onClick={() => setPicked(d)}
              className={`h-10 shrink-0 rounded-full border px-4 text-sm font-medium ${
                focus === d ? "border-brand bg-brand text-white" : "border-line text-body active:bg-wash"
              }`}
            >
              {d === null ? "전체" : `${d}일차`}
            </button>
          ))}
        </div>

        <ListToggles lists={allLists ?? []} shown={shownLists} onToggle={toggleList} />
        <div className="flex px-5 pb-6 empty:hidden">
          <BookingFilter count={neededCount} on={bookingOnly} onChange={setBookingOnly} />
        </div>

        {groups.map(({ day, entries }) => (
          <DaySection
            key={day}
            day={day}
            date={trip.start && addDays(trip.start, day - 1)}
            entries={entries}
            onAdd={() => setEditing({ day })}
            onEdit={(entry) => setEditing({ day, entry })}
          />
        ))}
      </main>

      {editingTrip && (
        <TripSheet
          trip={trip}
          onSave={(draft) => {
            updateTrip(trip.id, (t) => ({ ...t, ...draft }));
            setEditingTrip(false);
          }}
          onDelete={() => {
            removeTrip(trip.id);
            router.replace("/");
          }}
          onClose={() => setEditingTrip(false)}
        />
      )}

      {editing && (
        <EntrySheet
          day={editing.day}
          entry={editing.entry}
          fromList={
            editing.place && {
              place: editing.place,
              days: tripDays(trip),
              onDayChange: (day) => setEditing({ ...editing, day }),
            }
          }
          others={(trip.plan[editing.day] ?? []).filter((e) => e.id !== editing.entry?.id)}
          onSave={(value) => {
            const id = editing.entry?.id ?? newId();
            saveDay(editing.day, (list) => [...list.filter((e) => e.id !== id), { id, ...value }]);
          }}
          onDelete={
            editing.entry && (() => saveDay(editing.day, (list) => list.filter((e) => e.id !== editing.entry?.id)))
          }
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

/** 지도에 겹쳐 볼 장소 리스트 고르기 */
function ListToggles({
  lists,
  shown,
  onToggle,
}: {
  lists: PlaceList[];
  shown: PlaceList[];
  onToggle: (id: string) => void;
}) {
  return (
    <div className="border-t border-line pt-5 pb-3">
      <h2 className="px-5 text-sm font-bold">지도에 표시할 장소 리스트</h2>
      {lists.length === 0 ? (
        <p className="px-5 text-sm text-muted">
          아직 만든 리스트가 없어요.{" "}
          <Link href="/" className="inline-flex min-h-11 items-center font-medium text-brand underline underline-offset-4">
            메인에서 만들기
          </Link>
        </p>
      ) : (
        <div role="group" aria-label="지도에 표시할 장소 리스트" className="mt-3 flex gap-2 overflow-x-auto px-5 pb-3">
          {lists.map((list) => {
            const on = shown.includes(list);
            return (
              <button
                key={list.id}
                type="button"
                aria-pressed={on}
                onClick={() => onToggle(list.id)}
                style={on ? { borderColor: listColor(list), background: listColor(list) } : undefined}
                className={`flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium ${
                  on ? "text-white" : "border-line text-body active:bg-wash"
                }`}
              >
                <span
                  aria-hidden
                  style={{ background: on ? "#ffffff" : listColor(list) }}
                  className="size-2.5 rounded-full"
                />
                <span className="max-w-40 truncate">{list.name}</span>
                <span className="tabular">{list.places.length}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DaySection({
  day,
  date,
  entries,
  onAdd,
  onEdit,
}: {
  day: number;
  date: string | null;
  entries: Entry[];
  onAdd: () => void;
  onEdit: (entry: Entry) => void;
}) {
  return (
    <section aria-labelledby={`day-${day}`}>
      <div className="flex h-11 items-center gap-2 bg-wash px-5">
        <h2 id={`day-${day}`} className="text-sm font-bold">
          {day}일차
        </h2>
        {date && (
          <p className="tabular text-sm text-muted">
            {date.slice(5).replace("-", ".")} {WEEKDAYS[weekday(date)]}
          </p>
        )}
      </div>

      <div className="px-5 py-5">
        <ol>
          {entries.map((e, i) => {
            const next = entries[i + 1];
            return (
              <li key={e.id} className="relative flex gap-3 pb-3">
                <span aria-hidden className="absolute top-3 bottom-[-12px] left-[27px] w-px bg-line" />
                <div className="relative flex w-14 shrink-0 flex-col items-center gap-2 pt-3">
                  <span
                    style={{ background: dayColor(day) }}
                    className="tabular grid size-6 place-items-center rounded-full text-sm font-medium text-white"
                  >
                    {i + 1}
                  </span>
                  {next && <LegLink from={e.place} to={next.place} />}
                </div>
                <button
                  type="button"
                  onClick={() => onEdit(e)}
                  className="min-w-0 flex-1 rounded-lg border border-line px-4 py-3 text-left active:bg-wash"
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="tabular text-sm font-medium text-brand">
                      {slotTime(e.start)} ~ {slotTime(e.start + e.span)}
                      <span className="ml-2 font-normal text-muted">{formatDuration(e.span)}</span>
                    </span>
                    <BookingBadge value={e.booking} />
                  </span>
                  <span className="mt-0.5 block truncate font-medium">{e.place.name}</span>
                  <span className="block truncate text-sm text-muted">
                    {e.place.category} · {e.place.address}
                  </span>
                  {e.memo && (
                    <span className="mt-2 block border-t border-line pt-2 text-sm break-words whitespace-pre-wrap text-body">
                      {e.memo}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          onClick={onAdd}
          className="relative ml-[68px] flex h-12 w-[calc(100%-68px)] items-center justify-center rounded-lg border border-dashed border-brand/40 bg-white text-sm font-medium text-brand active:bg-brand-soft"
        >
          + 장소 추가
        </button>
      </div>
    </section>
  );
}

/** 다음 장소까지의 직선거리. 누르면 구글 지도 길찾기 */
function LegLink({ from, to }: { from: Place; to: Place }) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((to.lat - from.lat) * rad) / 2) ** 2 +
    Math.cos(from.lat * rad) * Math.cos(to.lat * rad) * Math.sin(((to.lon - from.lon) * rad) / 2) ** 2;
  const km = 12742 * Math.asin(Math.sqrt(h));
  const label = km < 1 ? `${Math.round(km * 100) * 10}m` : `${km.toFixed(km < 10 ? 1 : 0)}km`;
  return (
    <a
      href={`https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lon}&destination=${to.lat},${to.lon}`}
      target="_blank"
      rel="noreferrer"
      aria-label={`${to.name}까지 직선거리 ${label}, 구글 지도 길찾기`}
      className="tabular rounded-full bg-brand-soft px-2 py-1 text-xs whitespace-nowrap text-brand"
    >
      {label}
    </a>
  );
}
