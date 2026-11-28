import { createRoot } from "react-dom/client";
import CommunityApp from "./app/CommunityApp";
import { IdentityApp } from "./api/Kakao";
import { installKoreanValidation } from "./ui/korean-validation";
import { initAnalytics } from "./lib/analytics";
import { adoptLegacyHash, isAppPath, navigate, onRouteChange } from "./app/routing";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/live.css";
import "./styles/scene.css";
import "./styles/tailwind.css";
import "./home/home-overview.css";

// A shared /p/<id> link that reached the app shell (offline, local preview) still opens the post.
const shared = /^\/p\/([0-9a-f-]{36})\/?$/i.exec(location.pathname);
if (shared) history.replaceState(null, "", "/community/" + shared[1] + location.search);
// Older "#room/<id>" links (shared, notifications, push, bookmarks) open at their new address.
adoptLegacyHash();
// A trailing slash ("/admin/") reads the same as "/admin".
if (location.pathname.length > 1 && location.pathname.endsWith("/"))
  history.replaceState(null, "", location.pathname.slice(0, -1) + location.search);
// Each public address is its own page for search; private screens point back to home.
function syncCanonical() {
  const first = location.pathname.split("/")[1] || "";
  const path = ["", "community", "meet", "privacy", "terms"].includes(first)
    ? location.pathname
    : "/";
  const url = "https://eoulleong.kr" + path;
  document.querySelector('link[rel="canonical"]')?.setAttribute("href", url);
  document.querySelector('meta[property="og:url"]')?.setAttribute("content", url);
}
syncCanonical();
onRouteChange(syncCanonical);
// In-app links ("/terms", "/meet/<id>") move without reloading the page.
document.addEventListener("click", (e) => {
  const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (
    !a ||
    e.defaultPrevented ||
    e.button !== 0 ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.altKey ||
    (a.target && a.target !== "_self") ||
    a.hasAttribute("download") ||
    a.origin !== location.origin ||
    !isAppPath(a.pathname)
  )
    return;
  e.preventDefault();
  navigate(a.pathname + a.search);
});

// Re-register the push-only worker so subscriptions stay alive across deploys.
if ("serviceWorker" in navigator && location.protocol === "https:")
  navigator.serviceWorker
    .getRegistration()
    .then((reg) => {
      if (reg) void navigator.serviceWorker.register("/sw.js");
    })
    .catch(() => undefined);

initAnalytics();
installKoreanValidation();
createRoot(document.getElementById("root")!).render(
  <IdentityApp>{(key, config) => <CommunityApp key={key} config={config} />}</IdentityApp>,
);
