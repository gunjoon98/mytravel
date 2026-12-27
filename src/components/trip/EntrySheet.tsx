"use client";

import { useState } from "react";
import { PlaceSearch } from "./PlaceSearch";
import { SLOT_COUNT, formatDuration, isOccupied, maxSpanFrom, slotTime, type Entry, type Place } from "./types";
import { Sheet, primaryButton } from "./ui";

const DEFAULT_START = 8; // 10:00
const DEFAULT_SPAN = 2; // 1시간

/** 장소 추가(검색 → 시간) 또는 기존 일정의 시간 수정 */
export function EntrySheet({
  day,
  others,
  entry,
  fromList,
  onSave,
  onDelete,
  onClose,
}: {
  day: number;
  /** 같은 날의 다른 일정 */
  others: Entry[];
  entry?: Entry;
  /** 지도의 장소 리스트에서 고른 경우: 검색 대신 일차를 고름 */
  fromList?: { place: Place; days: number[]; onDayChange: (day: number) => void };
  onSave: (value: { place: Place; start: number; span: number }) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const free = Array.from({ length: SLOT_COUNT }, (_, i) => i).filter((i) => !isOccupied(others, i));
  const [place, setPlace] = useState<Place | null>(entry?.place ?? fromList?.place ?? null);
  const [picked, setPicked] = useState<number | null>(entry?.start ?? null);
  // 고른 시간이 없거나 바꾼 일차에서 이미 차 있으면, 마지막 일정이 끝나는 시간부터 이어서 제안
  const after = others.length ? Math.max(...others.map((e) => e.start + e.span)) : DEFAULT_START;
  const suggested = free.includes(after) ? after : (free[0] ?? 0);
  const start = picked !== null && free.includes(picked) ? picked : suggested;
  const [wanted, setWanted] = useState(entry?.span ?? DEFAULT_SPAN);
  const max = maxSpanFrom(others, start);
  const span = Math.min(wanted, max);

  const full = free.length === 0;
  const fullNotice = (
    <p className="py-6 text-center text-body">
      {day}일차는 빈 시간이 없어요. 다른 일정의 시간을 줄이거나 삭제한 뒤 추가하세요.
    </p>
  );

  if (full && !fromList) {
    return (
      <Sheet title={`${day}일차 장소 추가`} onClose={onClose}>
        {fullNotice}
      </Sheet>
    );
  }

  if (!place) {
    return (
      <Sheet title={`${day}일차 장소 추가`} onClose={onClose}>
        <PlaceSearch onPick={setPlace} />
      </Sheet>
    );
  }

  const select = "mt-2 h-12 w-full rounded-lg border border-line bg-white px-3 tabular outline-none focus:border-brand";

  return (
    <Sheet
      title={entry ? "일정 수정" : fromList ? "일정에 추가" : "시간 선택"}
      onClose={onClose}
      onBack={entry || fromList ? undefined : () => setPlace(null)}
      footer={
        <div className="flex gap-2.5">
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="h-[50px] shrink-0 rounded-lg border border-line px-6 font-medium text-danger active:bg-wash"
            >
              삭제
            </button>
          )}
          <button
            type="button"
            disabled={full}
            onClick={() => onSave({ place, start, span })}
            className={primaryButton}
          >
            {entry ? "저장" : `${day}일차에 추가`}
          </button>
        </div>
      }
    >
      <p className="text-lg font-bold">{place.name}</p>
      <p className="mt-1 text-sm text-muted">
        {place.category} · {place.address}
      </p>
      {fromList && (
        <label className="mt-6 block text-sm font-medium">
          일차
          <select value={day} onChange={(e) => fromList.onDayChange(Number(e.target.value))} className={select}>
            {fromList.days.map((d) => (
              <option key={d} value={d}>
                {d}일차
              </option>
            ))}
          </select>
        </label>
      )}
      {full ? (
        fullNotice
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-3">
          <label className="text-sm font-medium">
            시작
            <select value={start} onChange={(e) => setPicked(Number(e.target.value))} className={select}>
              {free.map((i) => (
                <option key={i} value={i}>
                  {slotTime(i)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            종료
            <select value={span} onChange={(e) => setWanted(Number(e.target.value))} className={select}>
              {Array.from({ length: max }, (_, i) => i + 1).map((s) => (
                <option key={s} value={s}>
                  {slotTime(start + s)} ({formatDuration(s)})
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </Sheet>
  );
}
