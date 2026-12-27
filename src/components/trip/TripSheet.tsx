"use client";

import { useState } from "react";
import { WEEKDAYS, addDays, diffDays, formatNights, formatRange, isoOf, today, weekday } from "./dates";
import { ChevronIcon, DeleteConfirm, IconButton, Sheet, primaryButton } from "./ui";
import { MAX_DAYS, type Trip } from "./types";

export type TripDraft = Pick<Trip, "title" | "start" | "dayCount">;

/** 여행 만들기·수정. 별도 페이지 없이 현재 화면 위에 열림 */
export function TripSheet({
  trip,
  onSave,
  onDelete,
  onClose,
}: {
  trip?: Trip;
  onSave: (draft: TripDraft) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(trip?.title ?? "");
  const [start, setStart] = useState<string | null>(trip?.start ?? null);
  const [end, setEnd] = useState<string | null>(
    trip?.start ? addDays(trip.start, trip.dayCount - 1) : null,
  );

  // 도착일을 누르지 않으면 당일치기. 날짜 미정인 여행은 기존 기간을 유지
  const dayCount = start ? diffDays(start, end ?? start) + 1 : (trip?.dayCount ?? 1);
  const hidden = trip
    ? Object.entries(trip.plan).reduce((n, [d, list]) => (Number(d) > dayCount ? n + list.length : n), 0)
    : 0;

  function pick(date: string) {
    // 출발일만 고른 상태에서 최대 기간 안의 뒷날을 누르면 도착일, 아니면 새 출발일
    if (start && !end && date >= start && diffDays(start, date) < MAX_DAYS) {
      setEnd(date);
    } else {
      setStart(date);
      setEnd(null);
    }
  }

  return (
    <Sheet
      title={trip ? "여행 수정" : "새 일정표 만들기"}
      onClose={onClose}
      footer={
        <button
          type="button"
          disabled={!start && !trip}
          onClick={() => onSave({ title: title.trim() || "일본여행", start, dayCount })}
          className={primaryButton}
        >
          {start
            ? `${formatRange(start, dayCount)} · ${formatNights(dayCount)} ${trip ? "저장" : "만들기"}`
            : trip
              ? "저장"
              : "날짜를 선택하세요"}
        </button>
      }
    >
      <label htmlFor="trip-title" className="text-lg font-bold">
        여행 이름
      </label>
      <input
        id="trip-title"
        value={title}
        maxLength={30}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="일본여행"
        className="mt-3 h-12 w-full rounded-lg border border-line px-4 outline-none placeholder:text-muted focus:border-brand"
      />

      <div className="mt-7 flex items-baseline gap-3">
        <h3 className="text-lg font-bold">언제 떠나시나요?</h3>
        <p className="text-sm text-brand">최대 {formatNights(MAX_DAYS)}</p>
      </div>
      <Calendar start={start} end={end} onPick={pick} />

      {hidden > 0 && (
        <p className="mt-3 rounded-lg bg-wash px-4 py-3 text-sm text-body">
          {dayCount}일차 이후에 넣은 장소 {hidden}곳은 숨겨지고, 기간을 다시 늘리면 나타납니다.
        </p>
      )}

      {onDelete && <DeleteConfirm label="여행 삭제" question="이 여행을 삭제할까요?" onDelete={onDelete} />}
    </Sheet>
  );
}

function Calendar({
  start,
  end,
  onPick,
}: {
  start: string | null;
  end: string | null;
  onPick: (date: string) => void;
}) {
  const now = today();
  const [month, setMonth] = useState((start ?? now).slice(0, 7));
  const [y, m] = month.split("-").map(Number);
  const first = isoOf(y, m - 1, 1);
  const length = Number(isoOf(y, m, 0).slice(8));
  const move = (n: number) => setMonth(isoOf(y, m - 1 + n, 1).slice(0, 7));

  return (
    <div className="mt-2">
      <div className="flex items-center justify-between">
        <IconButton label="이전 달" onClick={() => move(-1)}>
          <ChevronIcon className="rotate-180" />
        </IconButton>
        <p aria-live="polite" className="tabular font-medium text-body">
          {y}년 {m}월
        </p>
        <IconButton label="다음 달" onClick={() => move(1)}>
          <ChevronIcon />
        </IconButton>
      </div>

      <div className="grid grid-cols-7 border-t border-line pt-1 text-center">
        {WEEKDAYS.map((w, i) => (
          <span key={w} aria-hidden className={`py-2 text-sm ${dayTone(i)}`}>
            {w}
          </span>
        ))}
        {Array.from({ length }, (_, i) => {
          const date = addDays(first, i);
          const last = end ?? start;
          const isEdge = date === start || date === end;
          const inRange = !!start && !!last && date >= start && date <= last;
          const band =
            inRange && start !== last
              ? date === start
                ? "bg-linear-to-r from-transparent from-50% to-brand-soft to-50%"
                : date === last
                  ? "bg-linear-to-l from-transparent from-50% to-brand-soft to-50%"
                  : "bg-brand-soft"
              : "";
          return (
            <button
              key={date}
              type="button"
              onClick={() => onPick(date)}
              aria-pressed={inRange}
              aria-label={`${m}월 ${i + 1}일 ${WEEKDAYS[weekday(date)]}요일${date === now ? ", 오늘" : ""}`}
              style={i === 0 ? { gridColumnStart: weekday(first) + 1 } : undefined}
              className={`my-0.5 grid place-items-center ${band}`}
            >
              <span
                className={`tabular grid size-11 place-items-center rounded-full font-medium ${
                  isEdge
                    ? "bg-brand text-white"
                    : `${dayTone(weekday(date))} ${date === now ? "border-2 border-ink" : ""}`
                }`}
              >
                {i + 1}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function dayTone(day: number): string {
  return day === 0 ? "text-danger" : day === 6 ? "text-brand" : "";
}
