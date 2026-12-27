export const BOOKING_LABEL = { needed: "예약 필요", done: "예약 완료" } as const;
export type Booking = keyof typeof BOOKING_LABEL;

export type Place = {
  id: string;
  name: string;
  address: string;
  category: string;
  lat: number;
  lon: number;
  /** 장소 리스트에서만 씀. 일정의 예약 상태는 Entry.booking */
  booking?: Booking;
};

export type Entry = {
  id: string;
  /** 시작 슬롯 인덱스 (0 = 06:00) */
  start: number;
  /** 30분 단위 길이 */
  span: number;
  place: Place;
  /** 비어 있으면 저장하지 않음 */
  memo?: string;
  /** 예약이 필요 없으면 저장하지 않음 */
  booking?: Booking;
};

export type Trip = {
  id: string;
  title: string;
  /** 출발일 YYYY-MM-DD. 날짜를 아직 정하지 않았으면 null */
  start: string | null;
  dayCount: number;
  /** 1일차부터의 일정. 기간을 줄여도 남겨 두어 다시 늘리면 복원됨 */
  plan: Record<number, Entry[]>;
  /** 지도에 함께 표시할 장소 리스트. 삭제된 리스트의 id가 남아 있을 수 있음 */
  listIds?: string[];
};

/** 여행과 별개로 가고 싶은 곳을 모아 둔 목록 */
export type PlaceList = {
  id: string;
  name: string;
  /** LIST_COLORS의 번호. 다른 리스트를 지워도 색이 바뀌지 않게 저장함 */
  color: number;
  places: Place[];
};

export const MAX_DAYS = 10;
export const START_HOUR = 6;
export const SLOT_COUNT = 36; // 06:00 ~ 24:00

export function slotTime(index: number): string {
  const minutes = START_HOUR * 60 + index * 30;
  const h = Math.floor(minutes / 60);
  return `${String(h).padStart(2, "0")}:${minutes % 60 === 0 ? "00" : "30"}`;
}

export function formatDuration(span: number): string {
  const h = Math.floor(span / 2);
  if (h === 0) return "30분";
  return span % 2 === 1 ? `${h}시간 30분` : `${h}시간`;
}

/** 다음 일정(또는 24:00) 전까지 늘릴 수 있는 최대 길이 */
export function maxSpanFrom(entries: Entry[], start: number): number {
  return entries
    .filter((e) => e.start >= start)
    .reduce((min, e) => Math.min(min, e.start), SLOT_COUNT) - start;
}

export function isOccupied(entries: Entry[], index: number): boolean {
  return entries.some((e) => index >= e.start && index < e.start + e.span);
}

export function tripDays(trip: Trip): number[] {
  return Array.from({ length: trip.dayCount }, (_, i) => i + 1);
}

/** 여행 기간 안의 모든 일정을 일차·시간 순으로 */
export function tripEntries(trip: Trip): Entry[] {
  return tripDays(trip).flatMap((d) => trip.plan[d] ?? []);
}

/** 일차별 색: 지도 핀과 목록 번호가 같은 색을 씀 */
const DAY_COLORS = ["#f0525d", "#e07a00", "#4d9a1c", "#0e93a8", "#8a5cf0"];
export function dayColor(day: number): string {
  return DAY_COLORS[(day - 1) % DAY_COLORS.length];
}

/** 장소 리스트 색: 일차 색과 겹치지 않게 고름 */
const LIST_COLORS = ["#d6409f", "#2f5fd0", "#8a6438", "#3d4a5c", "#a39100"];
export function listColor(list: PlaceList): string {
  return LIST_COLORS[list.color % LIST_COLORS.length];
}

/** 가장 적게 쓰인 색 번호 */
export function nextListColor(lists: PlaceList[]): number {
  const used = LIST_COLORS.map((_, i) => lists.filter((l) => l.color === i).length);
  return used.indexOf(Math.min(...used));
}
