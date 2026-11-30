// Every date and time on screen is Korean time, whatever the device clock says.
export const KST = "Asia/Seoul";
const DAY = 86400000;
const KST_OFFSET = 9 * 3600000;

/** "YYYY-MM-DD" in Korean time, `offset` days from now. */
export const kstDay = (offset = 0, now = Date.now()) =>
  new Date(now + KST_OFFSET + offset * DAY).toISOString().slice(0, 10);
/** Today's date in Korean time ("YYYY-MM-DD"). */
export const koreanToday = (now = Date.now()) => kstDay(0, now);
/** Whole days from today (Korea) until a "YYYY-MM-DD" date; 0 is today, negative is past. */
export const daysUntil = (date: string, now = Date.now()) =>
  Math.round((Date.parse(date + "T00:00:00Z") - Date.parse(koreanToday(now) + "T00:00:00Z")) / DAY);
/** "YYYY-MM-DD" (Korean time) of an instant. */
export const dayKey = (iso: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: KST }).format(new Date(iso));

/** "11월 23일 월요일" for a "YYYY-MM-DD" date. */
export function dateText(date: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "long",
    timeZone: KST,
  }).format(new Date(date + "T12:00:00+09:00"));
}
/** "11월 23일 월요일" for an instant. */
export const dayLabel = (iso: string) =>
  new Intl.DateTimeFormat("ko-KR", {
    timeZone: KST,
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(new Date(iso));
/** "월" for a "YYYY-MM-DD" date. */
export const weekdayShort = (date: string) =>
  new Intl.DateTimeFormat("ko-KR", { weekday: "short", timeZone: KST }).format(
    new Date(`${date}T12:00:00+09:00`),
  );
/** "오후 9:20" */
export const clockTime = (value: number | string) =>
  new Intl.DateTimeFormat("ko-KR", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: KST,
  }).format(new Date(value));
/** "11. 23. 18:00" */
export const orderTime = (value: string) =>
  new Intl.DateTimeFormat("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: KST,
  }).format(new Date(value));
/** "11월 23일 (월) 18:30" */
export const timeLabel = (value: string) =>
  new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: KST,
  }).format(new Date(value));
/** "YYYY-MM-DDTHH:MM" for right now on this device, for min= on date/time inputs. */
export const nowForInput = (now = Date.now()) =>
  new Date(now - new Date(now).getTimezoneOffset() * 60000).toISOString().slice(0, 16);

// Recent posts read as "방금 · 5분 전 · 3시간 전 · 어제"; older ones show the date (with the year only if it differs).
export function relativeTime(value: string, now = Date.now()) {
  const t = Date.parse(value),
    diff = Math.max(0, now - t),
    minute = 60000;
  if (diff < minute) return "방금";
  if (diff < 60 * minute) return `${Math.floor(diff / minute)}분 전`;
  if (diff < 24 * 60 * minute) return `${Math.floor(diff / (60 * minute))}시간 전`;
  if (diff < 48 * 60 * minute) return "어제";
  const sameYear = new Date(t).getFullYear() === new Date(now).getFullYear();
  return new Intl.DateTimeFormat("ko-KR", {
    ...(sameYear ? {} : { year: "numeric" }),
    month: "long",
    day: "numeric",
    timeZone: KST,
  }).format(new Date(t));
}

// Policy dates always show the full date with the year.
export function fullDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: KST,
  }).format(new Date(value));
}
