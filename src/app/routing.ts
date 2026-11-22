// Hash routes (#today, #room/<id> …), the login intent kept across the Kakao redirect, and the nav order.
import { Home, CalendarDays, Car, MessageCircle } from "lucide-react";
export type Screen =
  | "community"
  | "map"
  | "today"
  | "evening"
  | "room"
  | "ride"
  | "chat"
  | "profile"
  | "admin"
  | "privacy"
  | "terms";
export type Intent = {
  action: "join" | "create" | "profile" | "interest" | "orderCreate" | "community";
  eventId?: string;
  recommendationId?: string;
  expiresAt: number;
};
export const intentKey = "eoulleong-live-login-intent";
export const destinations = {
  today: { id: "today", label: "홈", mobile: "홈", icon: Home },
  community: { id: "community", label: "커뮤니티", mobile: "커뮤니티", icon: MessageCircle },
  evening: { id: "evening", label: "내 어울렁", mobile: "내 어울렁", icon: CalendarDays },
  ride: { id: "ride", label: "함께 귀가", mobile: "함께 귀가", icon: Car },
} as const;
export const menu = [
  destinations.today,
  destinations.evening,
  destinations.community,
  destinations.ride,
];
export function route() {
  const [raw, id] = location.hash.slice(1).split("/");
  if (raw === "profile") history.replaceState(history.state, "", "#evening");
  return {
    page: (raw === "profile"
      ? "evening"
      : [
            "today",
            "community",
            "map",
            "evening",
            "room",
            "ride",
            "chat",
            "admin",
            "privacy",
            "terms",
          ].includes(raw)
        ? raw
        : "today") as Screen,
    id: /^[a-f0-9-]{36}$/i.test(id || "") ? id : null,
  };
}
export function savedIntent(): Intent | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(intentKey) || "null");
    if (
      v?.expiresAt > Date.now() &&
      v.expiresAt < Date.now() + 600001 &&
      ["join", "create", "profile", "interest", "orderCreate", "community"].includes(v.action)
    )
      return v;
  } catch {}
  return null;
}
