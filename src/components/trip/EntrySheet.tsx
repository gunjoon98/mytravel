"use client";

import { useState } from "react";
import { BookingField } from "./Booking";
import { PlaceNameField } from "./PlaceNameField";
import { PlaceSearch } from "./PlaceSearch";
import { SLOT_COUNT, formatDuration, isOccupied, maxSpanFrom, slotTime, type Entry, type Place } from "./types";
import { Sheet, primaryButton } from "./ui";

const DEFAULT_START = 8; // 10:00
const DEFAULT_SPAN = 2; // 1시간

/** 장소 추가(검색 → 시간) 또는 기존 일정의 이름·시간·예약·메모 수정 */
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
  onSave: (value: Omit<Entry, "id">) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const free = Array.from({ length: SLOT_COUNT }, (_, i) => i).filter((i) => !isOccupied(others, i));
  const [place, setPlace] = useState<Place | null>(entry?.place ?? fromList?.place ?? null);
  const [picked, setPicked] = useState<number | null>(entry?.start ?? null);
  const [name, setName] = useState(place?.name ?? "");
  // 고른 시간이 없거나 바꾼 일차에서 이미 차 있으면, 마지막 일정이 끝나는 시간부터 이어서 제안
  const after = others.length ? Math.max(...others.map((e) => e.start + e.span)) : DEFAULT_START;
  const suggested = free.includes(after) ? after : (free[0] ?? 0);
  const start = picked !== null && free.includes(picked) ? picked : suggested;
  const [wanted, setWanted] = useState(entry?.span ?? DEFAULT_SPAN);
  const [memo, setMemo] = useState(entry?.memo ?? "");
  const [booking, setBooking] = useState(entry ? entry.booking : fromList?.place.booking);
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
        <PlaceSearch
          onPick={(picked) => {
            setPlace(picked);
            setName(picked.name);
          }}
        />
      </Sheet>
    );
  }

  const select = "mt-2 h-12 w-full rounded-lg border border-line bg-white px-3 tabular outline-none focus:border-brand";

  return (
    <Sheet
      title={entry ? "일정 수정" : fromList ? "일정에 추가" : "이름과 시간"}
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
            onClick={() =>
              onSave({
                // 리스트의 예약 상태는 일정 쪽으로 옮겨 담음
                place: { ...place, name: name.trim() || place.name, booking: undefined },
                start,
                span,
                memo: memo.trim() || undefined,
                booking,
              })
            }
            className={primaryButton}
          >
            {entry ? "저장" : `${day}일차에 추가`}
          </button>
        </div>
      }
    >
      <PlaceNameField value={name} original={place.name} onChange={setName} />
      <p className="mt-2 text-sm text-muted">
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
        <>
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
          <BookingField value={booking} onChange={setBooking} />
          <label htmlFor="entry-memo" className="mt-6 block text-sm font-medium">
            메모 <span className="font-normal text-muted">(선택)</span>
          </label>
          <textarea
            id="entry-memo"
            value={memo}
            maxLength={500}
            rows={3}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="예약 번호, 먹을 메뉴, 준비물"
            className="mt-2 block w-full resize-none rounded-lg border border-line px-4 py-3 outline-none placeholder:text-muted focus:border-brand"
          />
        </>
      )}
    </Sheet>
  );
}
