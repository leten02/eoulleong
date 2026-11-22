import type { CommunityEvent } from "../api/community-types";
export type PublicPlace = { id: string; name: string; address: string; lat: number; lng: number };
export function parsePublicPlace(value: unknown): PublicPlace | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (
    typeof v.id !== "string" ||
    v.id.length > 80 ||
    typeof v.name !== "string" ||
    !v.name.trim() ||
    v.name.length > 160 ||
    typeof v.address !== "string" ||
    v.address.length > 240 ||
    typeof v.lat !== "number" ||
    !Number.isFinite(v.lat) ||
    Math.abs(v.lat) > 90 ||
    typeof v.lng !== "number" ||
    !Number.isFinite(v.lng) ||
    Math.abs(v.lng) > 180
  )
    return null;
  return { id: v.id, name: v.name.trim(), address: v.address.trim(), lat: v.lat, lng: v.lng };
}
export const kakaoPlaceLink = (name: string, place?: PublicPlace | null, to = false) =>
  place
    ? `https://map.kakao.com/link/${to ? "to" : "map"}/${encodeURIComponent(name)},${place.lat},${place.lng}`
    : "https://map.kakao.com/link/search/" + encodeURIComponent(name);
export function meetingSearchQuery(query: string, local: boolean) {
  const text = query.trim();
  return local && !text.includes("옥천") ? "옥천 " + text : text;
}

export type MeetingMapGroup = { key: string; place: PublicPlace; ids: string[] };
export function groupMeetingPlaces(events: CommunityEvent[]): MeetingMapGroup[] {
  const groups = new Map<string, MeetingMapGroup>();
  for (const event of events) {
    const place = parsePublicPlace(event.meetingLocation);
    if (!place) continue;
    const key = place.lat.toFixed(6) + "," + place.lng.toFixed(6);
    const group = groups.get(key);
    if (group) group.ids.push(event.id);
    else groups.set(key, { key, place, ids: [event.id] });
  }
  return [...groups.values()];
}
