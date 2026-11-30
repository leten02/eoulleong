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
        p.category === "policy" &&
        p.policy &&
        !p.title.startsWith(noticePrefix) &&
        (!p.policy.deadline || p.policy.deadline >= today),
    )
    .sort(
      (a, b) =>
        local(a) - local(b) ||
        (a.policy!.deadline || "9999").localeCompare(b.policy!.deadline || "9999") ||
        Date.parse(b.createdAt) - Date.parse(a.createdAt),
    );
}

/** Home's meetings and official programs, not group orders. */
export function homeCompanionList(events: readonly CommunityEvent[], now = Date.now()) {
  return homeInvitations(events, now).filter((e) => !e.order);
}

export const noticePrefix = "[공지]";
/** Policy posts are operator-only; member posts cannot impersonate a home notice. */
export function homeNotice(posts: readonly BoardPost[], now = Date.now()) {
  const today = koreanToday(now);
  return (
    [...posts]
      .filter(
        (p) =>
          p.category === "policy" &&
          p.policy &&
          p.title.startsWith(noticePrefix) &&
          Date.parse(p.createdAt) <= now &&
          now - Date.parse(p.createdAt) < 14 * 86400000 &&
          (!p.policy.deadline || p.policy.deadline >= today),
      )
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
