import { BOOKING_LABEL, type Booking } from "./types";

const OPTIONS: { value?: Booking; label: string }[] = [
  { label: "필요 없음" },
  { value: "needed", label: BOOKING_LABEL.needed },
  { value: "done", label: BOOKING_LABEL.done },
];

/** 예약 상태 고르기. 필요 없음은 undefined */
export function BookingField({ value, onChange }: { value?: Booking; onChange: (value?: Booking) => void }) {
  return (
    <fieldset className="mt-6">
      <legend className="text-sm font-medium">예약</legend>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {OPTIONS.map((option) => (
          <label
            key={option.label}
            className="relative grid h-12 cursor-pointer place-items-center rounded-lg border border-line text-sm text-body has-checked:border-brand has-checked:bg-brand-soft has-checked:font-medium has-checked:text-brand has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
          >
            <input
              type="radio"
              name="booking"
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** 예약이 필요 없으면 아무것도 보이지 않음 */
export function BookingBadge({ value }: { value?: Booking }) {
  if (!value) return null;
  return (
    <span
      className={`shrink-0 rounded border px-1.5 py-0.5 text-xs font-bold ${
        value === "needed" ? "border-danger/30 text-danger" : "border-brand/30 text-brand"
      }`}
    >
      {BOOKING_LABEL[value]}
    </span>
  );
}

/** 지도에 예약이 필요한 핀만 남기기. 해당 장소가 없으면 숨기되, 켜져 있으면 끌 수 있게 남김 */
export function BookingFilter({
  count,
  on,
  onChange,
}: {
  count: number;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  if (count === 0 && !on) return null;
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      className={`flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium ${
        on ? "border-danger bg-danger text-white" : "border-line text-body active:bg-wash"
      }`}
    >
      <span
        aria-hidden
        className={`grid size-4 place-items-center rounded-full text-xs font-bold ${
          on ? "bg-white text-danger" : "bg-danger text-white"
        }`}
      >
        !
      </span>
      {BOOKING_LABEL.needed}만 보기
      <span className="tabular">{count}</span>
    </button>
  );
}
