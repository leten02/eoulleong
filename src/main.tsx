import { createRoot } from "react-dom/client";
import CommunityApp from "./app/CommunityApp";
import { IdentityApp } from "./api/Kakao";
import { installKoreanValidation } from "./ui/korean-validation";
import { initAnalytics } from "./lib/analytics";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/live.css";
import "./styles/scene.css";
import "./styles/tailwind.css";

// A shared /p/<id> link that reached the app shell (offline, local preview) still opens the post.
const shared = /^\/p\/([0-9a-f-]{36})\/?$/i.exec(location.pathname);
if (shared) history.replaceState(null, "", "/" + location.search + "#community/" + shared[1]);
// /privacy and /terms are stable links for app stores and Kakao settings; /admin is the operators' shortcut.
const legal = /^\/(privacy|terms|admin)\/?$/.exec(location.pathname);
if (legal) history.replaceState(null, "", "/#" + legal[1]);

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
