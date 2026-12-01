import { useEffect, useState } from "react";
import { navigate, pathFromHash } from "../app/routing";
import {
  Bell,
  Car,
  Check,
  HelpCircle,
  ShoppingBasket,
  Sun,
  UserPlus,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import Modal from "../ui/Modal";
import TeongEmpty from "../ui/TeongEmpty";
import { communityApi } from "../api/community-api";
import { relativeTime } from "../lib/time";
import { notifyTitle } from "./notify-title";

type Item = {
  id: string;
  kind: string;
  title: string;
  body: string;
  link: string;
  createdAt: string;
  read: boolean;
};
const icons: Record<string, LucideIcon> = {
  join: UserPlus,
  reserve: ShoppingBasket,
  question: HelpCircle,
  answer: HelpCircle,
  ride: Car,
  "ride-ok": Check,
  "order.schedule": ShoppingBasket,
  "order.confirm": Check,
  cancel: XCircle,
  today: Sun,
};

export function NotificationBell({
  unread,
  onOpen,
  className = "",
}: {
  unread: number;
  onOpen: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`notify-bell ${className}`}
      aria-label={unread ? `알림 ${unread}개 안 읽음` : "알림"}
      onClick={onOpen}
    >
      <Bell size={22} />
      {unread > 0 && <b>{unread > 9 ? "9+" : unread}</b>}
    </button>
  );
}

export function NotificationInbox({
  onClose,
  onRead,
}: {
  onClose: () => void;
  onRead: () => void;
}) {
  const [items, setItems] = useState<Item[] | null>(null);
  useEffect(() => {
    communityApi<{ items: Item[] }>("notify.list", {})
      .then((r) => {
        setItems(r.items);
        if (r.items.some((i) => !i.read)) void communityApi("notify.read", {}).then(onRead);
      })
      .catch(() => setItems([]));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const open = (item: Item) => {
    onClose();
    if (item.link)
      requestAnimationFrame(() => {
        navigate(pathFromHash(item.link) || (item.link.startsWith("/") ? item.link : "/"));
      });
  };
  return (
    <Modal title="알림" onClose={onClose}>
      {items === null ? (
        <p className="detail-muted">불러오는 중…</p>
      ) : !items.length ? (
        <TeongEmpty compact word="조용" line="아직 알림이 없어요" />
      ) : (
        <ul className="notify-list">
          {items.map((item) => {
            const Icon = icons[item.kind] || Bell;
            return (
              <li key={item.id} className={item.read ? "" : "is-new"}>
                <button type="button" onClick={() => open(item)}>
                  <span className="notify-icon">
                    <Icon size={18} />
                  </span>
                  <span className="notify-text">
                    <strong>{notifyTitle(item)}</strong>
                    {item.body && <small>{item.body}</small>}
                    <time dateTime={item.createdAt}>{relativeTime(item.createdAt)}</time>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}

// Web push: asks permission, subscribes this device with the server's public key and saves it to my account.
const toKey = (base64: string) => {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4),
    raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
};
export function pushSupport() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window))
    return /iPhone|iPad/.test(navigator.userAgent) ? "ios-browser" : "none";
  return "ok";
}
export async function pushEnabled() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    return !!(await reg?.pushManager.getSubscription()) && Notification.permission === "granted";
  } catch {
    return false;
  }
}
export async function enablePush(publicKey: string) {
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  if ((await Notification.requestPermission()) !== "granted")
    throw Error("알림을 허용하지 않았어요. 브라우저 설정에서 허용해 주세요.");
  const sub =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: toKey(publicKey),
    }));
  const json = sub.toJSON();
  await communityApi("push.subscribe", {
    endpoint: sub.endpoint,
    p256dh: json.keys?.p256dh,
    auth: json.keys?.auth,
  });
}
export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await communityApi("push.unsubscribe", { endpoint: sub.endpoint }).catch(() => undefined);
    await sub.unsubscribe();
  }
}

export function PushToggle({
  publicKey,
  onNotice,
}: {
  publicKey: string;
  onNotice: (m: string) => void;
}) {
  const [on, setOn] = useState(false),
    [busy, setBusy] = useState(false),
    [blocked, setBlocked] = useState(false);
  const support = pushSupport();
  // A browser-level "block" can't be undone from the page, so say where to change it instead of staying silently 꺼짐.
  useEffect(() => {
    void pushEnabled().then(setOn);
    if (support === "ok") setBlocked(Notification.permission === "denied");
  }, [support]);
  if (!publicKey) return null;
  async function toggle() {
    if (blocked && !on) {
      setBlocked(Notification.permission === "denied");
      if (Notification.permission === "denied") {
        onNotice(
          "브라우저에서 알림이 막혀 있어요. 주소창 왼쪽 자물쇠 → 알림 → 허용으로 바꾼 뒤 다시 눌러 주세요.",
        );
        return;
      }
    }
    setBusy(true);
    try {
      if (on) {
        await disablePush();
        setOn(false);
        onNotice("이 기기 알림을 껐어요.");
      } else {
        await enablePush(publicKey);
        setOn(true);
        onNotice("이 기기로 알림을 보내 드릴게요.");
      }
    } catch (e) {
      if (support === "ok" && Notification.permission === "denied") setBlocked(true);
      onNotice(e instanceof Error ? e.message : "알림을 켜지 못했어요.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <li>
      <button
        type="button"
        disabled={busy || support !== "ok"}
        onClick={() => void toggle()}
        role="switch"
        aria-checked={on}
      >
        <span>이 기기로 알림 받기</span>
        <em>
          {support === "ios-browser"
            ? "홈 화면에 추가하면 켤 수 있어요"
            : support === "none"
              ? "이 브라우저는 안 돼요"
              : on
                ? "켜짐"
                : blocked
                  ? "브라우저에서 막혀 있어요"
                  : "꺼짐"}
        </em>
        {support === "ok" && <i className={`switch${on ? " is-on" : ""}`} aria-hidden="true" />}
      </button>
    </li>
  );
}
