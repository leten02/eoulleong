import { programRegistration } from "../meetings/official-programs";
import type { BoardPost, CommunityEvent } from "../api/community-types";
import { koreanToday } from "../lib/time";
import { orderState } from "../orders/shared-orders";

// Public home never fills empty slots with sample, cancelled or already-ended activities.
export function homeInvitations(events: readonly CommunityEvent[], now = Date.now()) {
  return [...events]
    .filter((e) => {
      if (e.isExample || e.status !== "open") return false;
      // Selected people still look for companions after registration closes, until the program starts.
      if (e.external) return Date.parse(e.startsAt) > now;
      if (e.order)
        return (
          ["collecting", "ready"].includes(orderState(e.order, false, now)) &&
          (e.order.scheduleTbd || Date.parse(e.endsAt) > now)
        );
      return Date.parse(e.endsAt) > now && e.count < e.capacity;
    })
    .sort(
      (a, b) =>
        Number(!!a.order) - Number(!!b.order) ||
        Number(!!a.order?.scheduleTbd) - Number(!!b.order?.scheduleTbd) ||
        Date.parse(a.startsAt) - Date.parse(b.startsAt),
    );
}

export function homeStories(posts: readonly BoardPost[]) {
  const sorted = [
    ...new Map(posts.filter((p) => p.category !== "policy").map((p) => [p.id, p])).values(),
  ].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  if (sorted.length < 2) return sorted;
  return [sorted[0], sorted.slice(1).find((p) => p.recap) || sorted[1]];
}

export function homeNews(posts: readonly BoardPost[], now = Date.now()) {
  const today = koreanToday(now);
  const local = (p: BoardPost) => (/옥천/.test(p.title + " " + p.policy?.eligibility) ? 0 : 1);
  return posts
    .filter(
      (p) =>
        p.category === "policy" && p.policy && (!p.policy.deadline || p.policy.deadline >= today),
    )
    .sort(
      (a, b) =>
        local(a) - local(b) ||
        (a.policy!.deadline || "9999").localeCompare(b.policy!.deadline || "9999") ||
        Date.parse(b.createdAt) - Date.parse(a.createdAt),
    );
}

export type TimeSlot = "all" | "lunch" | "after-work" | "weekend" | "today";
export const timeSlots: { id: TimeSlot; label: string }[] = [
  { id: "all", label: "전체" },
  { id: "lunch", label: "점심" },
  { id: "after-work", label: "퇴근 직후" },
  { id: "weekend", label: "주말" },
  { id: "today", label: "오늘" },
];
/** Korea time parts of an instant: weekday (0=Sun), hour and date. */
function kst(at: string) {
  const d = new Date(Date.parse(at) + 9 * 3600000);
  return { day: d.getUTCDay(), hour: d.getUTCHours(), date: d.toISOString().slice(0, 10) };
}
export function inTimeSlot(event: CommunityEvent, slot: TimeSlot, now = Date.now()) {
  if (slot === "all") return true;
  if (event.order?.scheduleTbd) return false;
  const t = kst(event.startsAt);
  if (slot === "today") return t.date === koreanToday(now);
  if (slot === "weekend") return t.day === 0 || t.day === 6;
  if (slot === "lunch") return t.day > 0 && t.day < 6 && t.hour >= 11 && t.hour < 14;
  return t.day > 0 && t.day < 6 && t.hour >= 17 && t.hour < 21;
}
/** Home's "같이 갈 사람을 찾아요": meetings and official programs, not group orders. */
export function homeCompanionList(events: readonly CommunityEvent[], now = Date.now()) {
  return homeInvitations(events, now).filter((e) => !e.order);
}

export const weeklyQuestionPrefix = "[이번 주 질문]";
/** 포동이's newest weekly question among the loaded stories, if any. */
export function weeklyQuestion(posts: readonly BoardPost[]) {
  return (
    [...posts]
      .filter((p) => p.title.startsWith(weeklyQuestionPrefix))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0] || null
  );
}

export type PolicyFit = { age: number | null; home: "okcheon" | "daejeon" | "other" | null };
/**
 * Narrows policies with what the notice itself says (age range, where you must live).
 * It never decides eligibility; unclear notices stay in the list.
 */
export function policyFits(post: BoardPost, fit: PolicyFit) {
  const text = `${post.title} ${post.policy?.eligibility || ""}`;
  const range = /만?\s*(\d{2})\s*[~∼-]\s*(\d{2})\s*세/.exec(text);
  if (fit.age != null && range && (fit.age < +range[1] || fit.age > +range[2])) return false;
  const mustLiveLocal = /(옥천|충북|충청북도)[^.]{0,14}(거주|주민|전입)/.test(text);
  if (fit.home && fit.home !== "okcheon" && mustLiveLocal) return false;
  return true;
}

/**
 * The home clock tile. Weekdays before 18:00 count down to the usual 퇴근 time;
 * after that (and on weekends) it counts what is still open today or this weekend.
 */
export function workClock(events: readonly CommunityEvent[], now = Date.now()) {
  const d = new Date(now + 9 * 3600000);
  const day = d.getUTCDay(),
    minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
  const weekend = day === 0 || day === 6;
  if (!weekend && minutes >= 9 * 60 && minutes < 18 * 60) {
    const left = 18 * 60 - minutes;
    return {
      label: "퇴근까지",
      value: left >= 60 ? `${Math.floor(left / 60)}h ${left % 60}m` : `${left}m`,
    };
  }
  const slot: TimeSlot = weekend ? "weekend" : "today";
  const count = events.filter((e) => inTimeSlot(e, slot, now) && Date.parse(e.endsAt) > now).length;
  return { label: weekend ? "이번 주말 약속" : "오늘 남은 약속", value: `${count}개` };
}

/** Days from today (Korea) until a YYYY-MM-DD date; 0 means today. */
export function daysUntil(date: string, now = Date.now()) {
  return Math.round(
    (Date.parse(date + "T00:00:00Z") - Date.parse(koreanToday(now) + "T00:00:00Z")) / 86400000,
  );
}

/** The official program to feature: most people going, then the soonest deadline, then start. */
export function featuredProgram(events: readonly CommunityEvent[], now = Date.now()) {
  const open = (e: CommunityEvent) => (programRegistration(e.external!, now) === "closed" ? 0 : 1);
  return (
    [...events]
      .filter((e) => e.external)
      .sort(
        (a, b) =>
          open(b) - open(a) ||
          (b.companions?.count || 0) - (a.companions?.count || 0) ||
          (a.external!.registrationEnd || "9999").localeCompare(
            b.external!.registrationEnd || "9999",
          ) ||
          Date.parse(a.startsAt) - Date.parse(b.startsAt),
      )[0] || null
  );
}

/** One grape per meeting that actually happened (not an official program, not cancelled, over). */
export function grapesOf(mine: readonly CommunityEvent[], now = Date.now()) {
  return mine.filter((e) => !e.external && e.status !== "cancelled" && Date.parse(e.endsAt) <= now);
}
