// 날짜는 YYYY-MM-DD 문자열로 다루고, 계산은 UTC로만 해서 시간대 오차를 없앰
const DAY_MS = 86_400_000;
export const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

const toMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

export function addDays(iso: string, n: number): string {
  return new Date(toMs(iso) + n * DAY_MS).toISOString().slice(0, 10);
}

export function diffDays(from: string, to: string): number {
  return Math.round((toMs(to) - toMs(from)) / DAY_MS);
}

export function weekday(iso: string): number {
  return new Date(toMs(iso)).getUTCDay();
}

/** 사용자 시간대 기준 오늘 */
export function today(): string {
  const d = new Date();
  return isoOf(d.getFullYear(), d.getMonth(), d.getDate());
}

export function isoOf(year: number, month: number, date: number): string {
  return new Date(Date.UTC(year, month, date)).toISOString().slice(0, 10);
}

/** 26.12.27 */
export function shortDate(iso: string): string {
  return iso.slice(2).replaceAll("-", ".");
}

export function formatRange(start: string, dayCount: number): string {
  if (dayCount === 1) return shortDate(start);
  return `${shortDate(start)} ~ ${shortDate(addDays(start, dayCount - 1))}`;
}

export function formatNights(dayCount: number): string {
  return dayCount === 1 ? "당일치기" : `${dayCount - 1}박 ${dayCount}일`;
}
