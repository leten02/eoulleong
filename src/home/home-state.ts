import type { CommunityEvent } from "../api/community-types";
export function nextHomeMeeting(
  events: readonly CommunityEvent[],
  now = Date.now(),
): CommunityEvent | null {
  return (
    [...events]
      .filter((event) => event.status === "open" && Date.parse(event.endsAt) > now)
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0] || null
  );
}

export function matchesHomeSearch(query: string, fields: readonly string[]): boolean {
  return fields
    .join(" ")
    .normalize("NFC")
    .toLocaleLowerCase("ko")
    .includes(query.trim().normalize("NFC").toLocaleLowerCase("ko"));
}

export function meetingEntryState(
  joined: boolean,
  count: number,
  capacity: number,
  isExample = false,
) {
  return isExample
    ? { label: "예시 모임 · 모집하지 않아요", disabled: true }
    : joined
      ? { label: "대기실 열기", disabled: false }
      : count >= capacity
        ? { label: "정원이 찼어요", disabled: true }
        : { label: "이 모임에 참여하기", disabled: false };
}
