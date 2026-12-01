// Path routes (/, /room/<id> …), the login intent kept across the Kakao redirect, and the nav order.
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
  | "terms"
  | "feedback";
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
const pages: Screen[] = [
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
  "feedback",
];
const uuid = /^[a-f0-9-]{36}$/i;
// "/" is home; everything else is /<screen> or /<screen>/<id>. /meet/<id> opens a meeting over home.
export const routeEvent = "eoulleong:route";
function parts() {
  const [raw = "", id = ""] = location.pathname.slice(1).split("/");
  return { raw, id };
}
/** "/community/<id>", "/" for home. */
export function pathOf(page: Screen | "meet", id?: string | null) {
  if (page === "profile") page = "evening";
  return page === "today" && !id ? "/" : "/" + page + (id ? "/" + id : "");
}
/** Old "#room/<id>" style links (shared earlier, notifications, push, bookmarks) → "/room/<id>". */
export function pathFromHash(hash: string) {
  const m = /^#?([a-z]+)(?:\/([A-Za-z0-9-]+))?$/.exec(hash);
  if (!m || ![...pages, "profile", "meet"].includes(m[1])) return null;
  return pathOf(m[1] as Screen | "meet", m[2]);
}
export function adoptLegacyHash() {
  const path = pathFromHash(location.hash);
  if (path) history.replaceState(history.state, "", path + location.search);
}
export function route() {
  const { raw, id } = parts();
  if (raw === "profile") history.replaceState(history.state, "", "/evening" + location.search);
  // An unknown address shows home, so it reads as home too.
  else if (raw && raw !== "meet" && !pages.includes(raw as Screen))
    history.replaceState(history.state, "", "/" + location.search);
  return {
    page: (raw === "profile" ? "evening" : pages.includes(raw as Screen) ? raw : "today") as Screen,
    id: uuid.test(id) && raw !== "meet" ? id : null,
  };
}
/** A path this app draws itself (not /api, /p/<id>, or a file). */
export function isAppPath(path: string) {
  const first = path.split("/")[1] || "";
  return first === "" || first === "meet" || first === "profile" || pages.includes(first as Screen);
}
/** The meeting a /meet/<id> address points at, if any. */
export function meetFromPath() {
  const { raw, id } = parts();
  return raw === "meet" && uuid.test(id) ? id : "";
}
/** Move inside the app without reloading. */
export function navigate(path: string, replace = false) {
  if (path !== location.pathname + location.search + location.hash)
    // A new entry starts clean: copying an open sheet's history marker would make closing it go back.
    if (replace) history.replaceState(history.state, "", path);
    else history.pushState(null, "", path);
  window.dispatchEvent(new Event(routeEvent));
}
export function onRouteChange(listener: () => void) {
  window.addEventListener("popstate", listener);
  window.addEventListener(routeEvent, listener);
  return () => {
    window.removeEventListener("popstate", listener);
    window.removeEventListener(routeEvent, listener);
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
