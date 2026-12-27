"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addDays, diffDays, formatNights, formatRange, today } from "./dates";
import { PlaceLists } from "./PlaceLists";
import { addTrip, newId, useTrips } from "./store";
import { TripSheet, type TripDraft } from "./TripSheet";
import { dayColor, tripDays, tripEntries, type Trip } from "./types";
import { NightsBadge, primaryButton, stroke } from "./ui";

export function TripList() {
  const trips = useTrips();
  const router = useRouter();
  const [creating, setCreating] = useState(false);

  function create(draft: TripDraft) {
    const id = newId();
    addTrip({ id, plan: {}, ...draft });
    router.push(`/trip/${id}`);
  }

  return (
    <>
      <main className="flex flex-1 flex-col px-5 pt-6 pb-32">
        <h1 className="text-lg font-bold">
          우리의 <span className="text-brand">여행 일정</span>
        </h1>

        {trips === null ? (
          <div className="mt-4 h-[108px] rounded-lg bg-wash" aria-hidden />
        ) : trips.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <p className="font-bold">아직 등록된 일정이 없어요</p>
            <p className="text-sm text-muted">여행 날짜를 고르면 일정표가 만들어집니다.</p>
          </div>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {sortTrips(trips, today()).map((trip) => (
              <li key={trip.id}>
                <TripCard trip={trip} now={today()} />
              </li>
            ))}
          </ul>
        )}

        <PlaceLists />
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[480px] rounded-t-2xl bg-white px-5 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-[0_-2px_12px_rgb(0_0_0/0.07)]">
        <button type="button" onClick={() => setCreating(true)} className={primaryButton}>
          새 일정표 만들기
        </button>
      </div>

      {creating && <TripSheet onSave={create} onClose={() => setCreating(false)} />}
    </>
  );
}

const isPast = (t: Trip, now: string) => !!t.start && addDays(t.start, t.dayCount - 1) < now;

/** 다가오는 여행을 가까운 순으로, 날짜 미정, 지난 여행(최근 순) 순서 */
function sortTrips(trips: Trip[], now: string): Trip[] {
  const rank = (t: Trip) => (!t.start ? 1 : isPast(t, now) ? 2 : 0);
  return [...trips].sort((a, b) => {
    const r = rank(a) - rank(b);
    if (r !== 0 || !a.start || !b.start) return r;
    return rank(a) === 2 ? b.start.localeCompare(a.start) : a.start.localeCompare(b.start);
  });
}

function dDay(trip: Trip, now: string): string | null {
  if (!trip.start) return null;
  if (isPast(trip, now)) return "지난 여행";
  const left = diffDays(now, trip.start);
  return left > 0 ? `D-${left}` : "여행 중";
}

function TripCard({ trip, now }: { trip: Trip; now: string }) {
  const entries = tripEntries(trip);
  const status = dDay(trip, now);
  const past = isPast(trip, now);

  return (
    <Link
      href={`/trip/${trip.id}`}
      className="flex gap-4 rounded-lg border border-line bg-white p-3 shadow-[0_2px_8px_rgb(0_0_0/0.05)] active:bg-wash"
    >
      <RouteThumb trip={trip} />
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
        <div className="flex items-center gap-2">
          <h2 className="min-w-0 flex-1 truncate font-bold">{trip.title}</h2>
          {status && (
            <span className={`tabular shrink-0 text-sm font-bold ${past ? "text-muted" : "text-brand"}`}>
              {status}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="tabular text-sm text-body">
            {trip.start ? formatRange(trip.start, trip.dayCount) : "날짜 미정"}
          </span>
          <NightsBadge>{formatNights(trip.dayCount)}</NightsBadge>
        </div>
        <p className="truncate text-sm text-muted">
          {entries.length === 0 ? "아직 넣은 장소가 없어요" : entries.map((e) => e.place.name).join(", ")}
        </p>
      </div>
    </Link>
  );
}

/** 실제 장소 좌표로 그린 작은 동선 그림 */
function RouteThumb({ trip }: { trip: Trip }) {
  const stops = tripDays(trip).flatMap((d) =>
    (trip.plan[d] ?? []).map((e) => ({ id: e.id, color: dayColor(d), lat: e.place.lat, lon: e.place.lon })),
  );
  const box = "grid size-20 shrink-0 place-items-center rounded-md bg-brand-soft text-brand";

  if (stops.length === 0) {
    return (
      <span className={box}>
        <svg viewBox="0 0 24 24" className="size-7" {...stroke}>
          <path d="M12 21s7-6.2 7-11.5A7 7 0 005 9.500C5 14.800 12 21 12 21z" />
          <circle cx="12" cy="9.500" r="2.500" />
        </svg>
      </span>
    );
  }

  const lats = stops.map((s) => s.lat);
  const lons = stops.map((s) => s.lon);
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const midLon = (Math.min(...lons) + Math.max(...lons)) / 2;
  const squash = Math.cos((midLat * Math.PI) / 180); // 위도에 따른 경도 폭 보정
  const extent = Math.max(
    Math.max(...lats) - Math.min(...lats),
    (Math.max(...lons) - Math.min(...lons)) * squash,
    1e-6,
  );
  const points = stops.map((s) => ({
    ...s,
    x: 40 + (((s.lon - midLon) * squash) / extent) * 52,
    y: 40 - ((s.lat - midLat) / extent) * 52,
  }));

  return (
    <span className={box}>
      <svg viewBox="0 0 80 80" className="size-20" aria-hidden>
        <polyline
          points={points.map((p) => `${p.x},${p.y}`).join(" ")}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.5"
          strokeWidth="2"
          strokeDasharray="4 4"
        />
        {points.map((p) => (
          <circle key={p.id} cx={p.x} cy={p.y} r="4.500" fill={p.color} stroke="#fff" strokeWidth="1.5" />
        ))}
      </svg>
    </span>
  );
}
