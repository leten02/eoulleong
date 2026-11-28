import type { BoardPost, CommunityEvent } from "../api/community-types";
import { koreanToday } from "../lib/time";
import { orderState } from "../orders/shared-orders";
import { programRecruiting } from "../meetings/official-programs";

// Public home never fills empty slots with sample, cancelled or already-ended activities.
export function homeInvitations(events: readonly CommunityEvent[], now = Date.now()) {
  return [...events]
    .filter((e) => {
      if (e.isExample || e.status !== "open") return false;
      if (e.external) return Date.parse(e.endsAt) > now && programRecruiting(e.external, now);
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
