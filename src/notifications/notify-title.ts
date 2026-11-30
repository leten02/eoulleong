import { dayKey, koreanToday } from "../lib/time";

/** "오늘 14:00 어울렁이 있어요" was true on the day it was sent; later it names that day instead. */
export function notifyTitle(
  item: { kind: string; title: string; createdAt: string },
  now = Date.now(),
) {
  if (item.kind !== "today" || !item.title.startsWith("오늘 ")) return item.title;
  const day = dayKey(item.createdAt);
  if (day === koreanToday(now)) return item.title;
  const [, m, d] = day.split("-").map(Number);
  return `${m}월 ${d}일 ` + item.title.slice(3).replace("있어요", "있었어요");
}
