// Google Analytics 4: where people come from (KakaoTalk, search, a shared link) and which key steps they take.
// Loads only when VITE_GA_ID is set at build time, so local builds and tests send nothing.
// No user ids, nicknames or post text are sent; screens are reported by name with ids removed.
type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

const id = import.meta.env.VITE_GA_ID as string | undefined;
const names: Record<string, string> = {
  today: "홈",
  community: "커뮤니티",
  map: "지도",
  evening: "내 어울렁",
  room: "대기실",
  ride: "함께 귀가",
  chat: "대화",
  admin: "운영",
  privacy: "개인정보처리방침",
  terms: "이용약관",
  meet: "모임 상세",
};

/** "/community/<uuid>" → "/community/post"; "/meet/<uuid>" → "/meet". Keeps reports grouped by screen. */
export function screenPath(path: string) {
  const [raw = "", rest] = path.replace(/^[#/]/, "").split("/");
  const page = raw in names ? raw : "today";
  return "/" + page + (page === "community" && rest ? "/post" : "");
}

function send(...args: unknown[]) {
  window.gtag?.(...args);
}
function pageView() {
  const path = screenPath(location.pathname);
  send("event", "page_view", {
    page_location: location.origin + path + location.search,
    page_path: path,
    page_title: names[path.split("/")[1]] || "홈",
  });
}

export function initAnalytics() {
  if (!id || !/^G-[A-Z0-9]+$/.test(id) || window.gtag) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // gtag.js reads the arguments object itself, so it must be pushed as-is.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  send("js", new Date());
  // Screens are sent by hand (hash routes), and ad features stay off.
  send("config", id, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  // The first view carries the landing query (utm_*), before the app tidies the address bar.
  pageView();
  // Screens change through history (in-app moves, back and forward).
  let last = location.pathname;
  const changed = () => {
    if (location.pathname === last) return;
    last = location.pathname;
    pageView();
  };
  window.addEventListener("popstate", changed);
  window.addEventListener("eoulleong:route", changed);
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
  document.head.appendChild(script);
}

// Finished actions worth counting, keyed by API operation.
const actions: Record<string, string> = {
  "event.join": "join_meeting",
  "proposal.create": "propose_meeting",
  "order.create": "create_order",
  "order.reserve": "join_order",
  "board.create": "create_post",
  "board.comment.create": "create_comment",
  "board.vote": "poll_vote",
  "message.send": "send_message",
  "greeting.send": "send_greeting",
};
export function trackOperation(op: string) {
  if (actions[op]) send("event", actions[op]);
}
export function trackEvent(name: string, params?: Record<string, string>) {
  send("event", name, params);
}
