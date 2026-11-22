import CommunityHub from "../community/CommunityHub";
import PostEditor from "../community/board/PostEditor";
import {
  SharedOrderDiscovery,
  OrderDetails,
  ReserveOrderForm,
  OrderSummary,
} from "../orders/SharedOrders";
import OrderProposalChat from "../orders/OrderProposalChat";
import { orderTemplate, type OrderTemplateId } from "../orders/shared-orders";
import useMobileChrome from "./useMobileChrome";
import AmbientWeather, { useAmbientWeather } from "../home/AmbientWeather";
import WeatherPrecipitation from "../home/WeatherPrecipitation";
import HomeMeetingMap from "../map/HomeMeetingMap";
import MeetingMap from "../map/MeetingMap";
import { useState, useEffect, useRef, useCallback, type FormEvent } from "react";
import {
  Home,
  CalendarDays,
  CalendarClock,
  Car,
  UserRound,
  ChevronRight,
  Bell,
  ArrowRight,
  ChevronLeft,
  Users,
  MapPin,
  Settings2,
  MessageCircle,
  ShieldCheck,
  Check,
  Search,
  X,
  Plus,
} from "lucide-react";
import MascotMotion, { type MascotAction } from "../characters/MascotMotion";
import BrandWordmark from "./BrandWordmark";
import HomeIntro from "../home/HomeIntro";
import HomeHero from "../home/HomeHero";
import PageScene from "./PageScene";
import { useSceneEdge } from "./scene-edge";
import { MyEoulleongHeader, RideRoute } from "./PageIdentity";
import { nextHomeMeeting, matchesHomeSearch, meetingEntryState } from "../home/home-state";
import MeetingReflection, { FeelingCharacter, feelingLabels } from "../meetings/MeetingReflection";
import GatheringCalendar from "../meetings/GatheringCalendar";
import { activityIdea, type ActivityIdea } from "../home/activity-ideas";
import DisabledHint from "../ui/DisabledHint";
import TeongEmpty from "../ui/TeongEmpty";
import Modal from "../ui/Modal";
import { KakaoAccount, type KakaoConfig } from "../api/Kakao";
import { FriendAvatar } from "../characters/FriendAvatar";
import MeetHello from "../meetings/MeetHello";
import PersonaPicker from "../characters/ParticipationPersona";
import { LiveParticipation, EditReturnPlan } from "../meetings/MeetingForms";
import ProposalChat from "../community/greetings/ProposalChat";
import KakaoChat from "../meetings/KakaoChat";
import CommunityReturns from "../meetings/RideHome";
import RideLanding from "../meetings/RideLanding";
import HomeDiscover from "../home/HomeDiscover";
import CreateSheet from "./CreateSheet";
import OrderSchedule from "../orders/OrderSchedule";
import { PlaceActions, MeetingQuestions } from "../meetings/MeetingDetailExtras";
import MeetingGuidedDetails from "../meetings/MeetingGuidedDetails";
import { NotificationBell, NotificationInbox, PushToggle } from "../notifications/Notifications";
import {
  ReportSheet,
  MemberActions,
  BlockedList,
  AdminReports,
  useReportRequests,
  type MemberTarget,
} from "../safety/Safety";
import { hasMenu, itemsText } from "../orders/shared-orders";
import { GrapeArt, CarArt } from "../ui/Illustrations";
import { parsePublicPlace } from "../map/places";
import PrivacyPolicy from "../legal/PrivacyPolicy";
import Terms from "../legal/Terms";
import DropPointForm from "../meetings/DropPointForm";
import { communityApi, CommunityError } from "../api/community-api";
import { dateText, gatheringImage } from "../meetings/planning";
import type {
  CommunityBoot,
  CommunityEvent,
  CommunityRoom,
  CommunityUser,
  ReviewRequest,
  ReturnPlan,
  ParticipationRecord,
} from "../api/community-types";
import type { ParticipationPersona } from "../characters/persona";
type Screen =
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
type Intent = {
  action: "join" | "create" | "profile" | "interest" | "orderCreate" | "community";
  eventId?: string;
  recommendationId?: string;
  expiresAt: number;
};
const intentKey = "eoulleong-live-login-intent";
const destinations = {
  today: { id: "today", label: "홈", mobile: "홈", icon: Home },
  community: { id: "community", label: "커뮤니티", mobile: "커뮤니티", icon: MessageCircle },
  evening: { id: "evening", label: "내 어울렁", mobile: "내 어울렁", icon: CalendarDays },
  ride: { id: "ride", label: "함께 귀가", mobile: "함께 귀가", icon: Car },
} as const;
// Web sidebar and mobile dock share one order.
const menu = [destinations.today, destinations.evening, destinations.community, destinations.ride];
function route() {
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
function savedIntent(): Intent | null {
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
function Brand() {
  return (
    <>
      <span className="logo-mark" aria-hidden="true">
        <img src="/brand-mark.svg" alt="" />
      </span>
      <BrandWordmark />
    </>
  );
}
function EventCard({
  event,
  joined,
  onOpen,
  record,
  onReflect,
  onRecap,
  entryLabel,
}: {
  event: CommunityEvent;
  joined: boolean;
  onOpen: () => void;
  record?: ParticipationRecord;
  onReflect?: () => void;
  onRecap?: () => void;
  entryLabel?: string;
}) {
  return (
    <article className="live-event-card">
      <button
        className="live-event-picture"
        onClick={onOpen}
        disabled={event.status === "cancelled"}
        aria-label={event.title + " 자세히 보기"}
      >
        <img src={gatheringImage(event)} alt={event.activity + " 그림"} />
        {event.status === "cancelled" ? (
          <span className="is-cancelled">취소됨</span>
        ) : (
          joined && (
            <span>{new Date(event.endsAt).getTime() <= Date.now() ? "지난 모임" : "참여 중"}</span>
          )
        )}
      </button>
      <div className="live-event-copy">
        <p className="program-date">
          {event.order?.scheduleTbd ? "날짜 미정" : `${dateText(event.date)} · ${event.start}`}
        </p>
        <h2>{event.title}</h2>
        <p>
          <MapPin size={15} />
          {event.meetingPoint}
        </p>
        <div className="live-event-foot">
          <span>
            <Users size={15} />
            {event.order
              ? `${event.order.quantity}/${event.order.minimum}${event.order.unit}`
              : `${event.count}/${event.capacity}명`}
          </span>
          <span>{event.isExample ? "화면 확인용 예시" : "모임지기 " + event.hostAlias}</span>
        </div>
        {event.status === "cancelled" ? (
          <p className="live-cancelled-note">{event.order ? "주문이" : "모임이"} 취소됐어요.</p>
        ) : (
          <button className="btn primary full" onClick={onOpen}>
            {event.isExample
              ? "예시 모임 보기"
              : joined
                ? entryLabel || (event.order ? "주문 대기실 열기" : "대기실 열기")
                : event.order
                  ? "주문 내용 보기"
                  : "모임 자세히 보기"}
            <ArrowRight size={16} />
          </button>
        )}
        {record &&
          onReflect &&
          event.status !== "cancelled" &&
          new Date(event.endsAt).getTime() <= Date.now() && (
            <button className="live-reflection-button" onClick={onReflect}>
              {record.feeling ? (
                <>
                  <FeelingCharacter avatar={record.avatar} feeling={record.feeling} />
                  {feelingLabels[record.feeling]} · 수정
                </>
              ) : (
                "그날의 느낌 남기기"
              )}
            </button>
          )}
        {onRecap && (
          <button type="button" className="text-link live-recap-button" onClick={onRecap}>
            <MessageCircle size={17} />
            커뮤니티에 후기 남기기
          </button>
        )}
      </div>
    </article>
  );
}
function Empty({
  title,
  body,
  action,
  onClick,
  mascot = "wave",
}: {
  title: string;
  body: string;
  action: string;
  onClick: () => void;
  mascot?: MascotAction;
}) {
  return (
    <section className="live-empty">
      <div className="live-empty-art" aria-hidden="true">
        <MascotMotion action={mascot} />
      </div>
      <h2>{title}</h2>
      <p>{body}</p>
      <button className="btn primary" onClick={onClick}>
        {action}
        <ArrowRight size={16} />
      </button>
    </section>
  );
}
export default function CommunityApp({ config }: { config: KakaoConfig }) {
  const ambient = useAmbientWeather();
  useMobileChrome(ambient.scene);
  const initial = useRef(route());
  const [page, setPage] = useState<Screen>(initial.current.page),
    [selected, setSelected] = useState<string | null>(initial.current.id),
    [boot, setBoot] = useState<CommunityBoot | null>(null),
    [room, setRoom] = useState<CommunityRoom | null>(null),
    [roomError, setRoomError] = useState(""),
    [error, setError] = useState(""),
    [bootError, setBootError] = useState(""),
    [busy, setBusy] = useState(false),
    [expired, setExpired] = useState(false),
    [notice, setNotice] = useState("");
  const [modal, setModal] = useState<
      | null
      | "login"
      | "details"
      | "join"
      | "create"
      | "persona"
      | "plan"
      | "verify"
      | "leave"
      | "cancelEvent"
      | "reflection"
      | "recap"
      | "orderCreate"
      | "orderDetails"
      | "orderReserve"
      | "drop"
    >(null),
    [detail, setDetail] = useState<CommunityEvent | null>(null);
  const [orderKind, setOrderKind] = useState<OrderTemplateId>("split");
  const [recapEvent, setRecapEvent] = useState<CommunityEvent | null>(null);
  const [reflectionEvent, setReflectionEvent] = useState<CommunityEvent | null>(null);
  const [homeQuery, setHomeQuery] = useState("");
  const ownHash = useRef(""); // hash set by go(); its hashchange keeps the notice
  const [mapSearch, setMapSearch] = useState<HTMLLabelElement | null>(null);
  useSceneEdge(mapSearch, page === "map");
  const [roomHeading, setRoomHeading] = useState<HTMLDivElement | null>(null);
  useSceneEdge(roomHeading, page === "room" && room?.event.id === selected, 12, true);
  const [calendarDate, setCalendarDate] = useState<string | null>(null);
  const [myTab, setMyTab] = useState<"next" | "past">("next");
  const [showInbox, setShowInbox] = useState(false),
    [readAll, setReadAll] = useState(false);
  const pendingMeet = useRef(location.hash.startsWith("#meet/") ? location.hash.slice(6) : "");
  const [reportTarget, setReportTarget] = useReportRequests(),
    [memberAction, setMemberAction] = useState<MemberTarget | null>(null),
    [showBlocked, setShowBlocked] = useState(false);
  const [queue, setQueue] = useState<ReviewRequest[]>([]),
    [workplace, setWorkplace] = useState("");
  const active = useRef<string | null>(null),
    bootRequest = useRef(0),
    roomRequest = useRef(0),
    writing = useRef(false),
    handledReturn = useRef(false),
    loginIntent = useRef<Intent>({ action: "profile", expiresAt: 0 });
  const bootFlight = useRef<AbortController | null>(null),
    roomFlight = useRef<AbortController | null>(null);
  // Only a room or ride page owns a gathering id; on community pages `selected` is a post id.
  active.current = page === "room" || page === "ride" || page === "chat" ? selected : null;
  const me = expired ? null : boot?.me || null;
  const refreshBoot = useCallback(async (force = false) => {
    if (bootFlight.current && !bootFlight.current.signal.aborted && !force) return;
    bootFlight.current?.abort();
    const controller = new AbortController();
    bootFlight.current = controller;
    const request = ++bootRequest.current;
    try {
      const next = await communityApi<CommunityBoot>("bootstrap", {}, controller.signal);
      if (request === bootRequest.current) {
        setBoot({
          ...next,
          mine: next.mine.filter((e) => e.status !== "cancelled"),
          cancelledMine: next.mine.filter((e) => e.status === "cancelled"),
        });
        setExpired(false);
        setBootError("");
      }
    } catch (e) {
      if (!controller.signal.aborted && request === bootRequest.current)
        setBootError(
          e instanceof CommunityError && e.status === 0
            ? "모임 정보를 불러오지 못했어요. 연결을 다시 확인해 주세요."
            : e instanceof Error
              ? e.message
              : "서버 연결을 확인해 주세요.",
        );
    } finally {
      if (bootFlight.current === controller) bootFlight.current = null;
    }
  }, []);
  const refreshRoom = useCallback(async (id: string, force = false) => {
    if (roomFlight.current && !roomFlight.current.signal.aborted && !force) return;
    roomFlight.current?.abort();
    const controller = new AbortController();
    roomFlight.current = controller;
    const request = ++roomRequest.current;
    try {
      const next = await communityApi<CommunityRoom>(
        "snapshot",
        { gatheringId: id },
        controller.signal,
      );
      if (request === roomRequest.current && active.current === id) {
        setRoom(next);
        setRoomError("");
      }
    } catch (e) {
      if (!controller.signal.aborted && request === roomRequest.current && active.current === id) {
        if (e instanceof CommunityError && (e.status === 401 || e.status === 403)) {
          setRoom(null);
          if (e.status === 401) setExpired(true);
        }
        setRoomError(e instanceof Error ? e.message : "대기실을 불러오지 못했어요.");
      }
    } finally {
      if (roomFlight.current === controller) roomFlight.current = null;
    }
  }, []);
  useEffect(() => {
    void refreshBoot();
    const timer = setInterval(() => {
      if (!document.hidden) void refreshBoot();
    }, 10000);
    const visible = () => {
      if (!document.hidden) void refreshBoot();
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
      bootFlight.current?.abort();
      bootRequest.current++;
    };
  }, [refreshBoot]);
  useEffect(() => {
    if (page === "ride" && selected && room?.event.id === selected && room.event.order)
      go("room", selected);
  }, [page, selected, room]);
  useEffect(() => {
    const listener = () => {
      const next = route();
      setPage(next.page);
      setSelected(next.id);
      setModal(null);
      setError("");
      if (location.hash.slice(1) !== ownHash.current) setNotice("");
      ownHash.current = "";
    };
    window.addEventListener("hashchange", listener);
    return () => window.removeEventListener("hashchange", listener);
  }, []);
  useEffect(() => {
    setRoom(null);
    setRoomError("");
    if (!selected || !["room", "ride", "chat"].includes(page)) return;
    void refreshRoom(selected);
    const timer = setInterval(() => {
      if (!document.hidden) void refreshRoom(selected);
    }, 3000);
    return () => {
      clearInterval(timer);
      roomFlight.current?.abort();
      roomRequest.current++;
    };
  }, [page, selected, refreshRoom]);
  useEffect(() => {
    if (error) {
      const el =
        document.querySelector<HTMLElement>("dialog[open] .form-error") ||
        document.querySelector<HTMLElement>(".live-global-error");
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "nearest" });
    }
  }, [error]);
  const refreshQueue = useCallback(async () => {
    try {
      const result = await communityApi<{ requests: ReviewRequest[] }>("admin.queue");
      setQueue(result.requests);
    } catch (e) {
      setError(e instanceof Error ? e.message : "검토 요청을 확인하지 못했어요.");
    }
  }, []);
  useEffect(() => {
    if (page !== "admin" || me?.role !== "admin") return;
    void refreshQueue();
    const timer = setInterval(() => {
      if (!document.hidden) void refreshQueue();
    }, 10000);
    return () => clearInterval(timer);
  }, [page, me?.role, refreshQueue]);
  function go(next: Screen, id?: string) {
    if (next === "profile") next = "evening";
    setModal(null);
    setError("");
    setNotice("");
    setPage(next);
    setSelected(id || null);
    ownHash.current = next + (id ? "/" + id : "");
    location.hash = ownHash.current;
    document.querySelector(".app-body")?.scrollTo({ top: 0, behavior: "instant" });
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function openRoom(id: string, next: "room" | "ride" | "chat" = "room") {
    go(next, id);
  }
  function showModal(kind: typeof modal) {
    setError("");
    setModal(kind);
  }
  function begin(action: Intent["action"], event?: CommunityEvent, recommendation?: string) {
    if (event?.isExample) {
      details(event);
      return;
    }
    if (!boot) {
      setError("서버에 다시 연결한 뒤 이용해 주세요.");
      return;
    }
    if (action === "create" && !boot.greetingEnabled) {
      setError("약속 제안을 준비하고 있어요.");
      return;
    }
    if (!me) {
      loginIntent.current = {
        action,
        eventId: event?.id,
        recommendationId: action === "orderCreate" ? recommendation : undefined,
        expiresAt: Date.now() + 600000,
      };
      showModal("login");
      return;
    }
    if (action === "community") {
      go("community");
      return;
    }
    if (action === "orderCreate") {
      setOrderKind(orderTemplate(recommendation).kind);
      showModal("orderCreate");
      return;
    }
    if (action === "create") {
      showModal("create");
      return;
    }
    if (action === "profile") {
      go("profile");
      return;
    }
    if (event) {
      if (boot.mine.some((m) => m.id === event.id) && !event.order) openRoom(event.id);
      else {
        setDetail(event);
        showModal(event.order ? "orderReserve" : "join");
      }
    }
  }
  function beforeLogin() {
    try {
      sessionStorage.setItem(
        intentKey,
        JSON.stringify({ ...loginIntent.current, expiresAt: Date.now() + 600000 }),
      );
    } catch {}
  }
  useEffect(() => {
    if (!boot || config.identityPending || handledReturn.current) return;
    const result = new URLSearchParams(location.search).get("auth");
    if (!["success", "failed", "retry"].includes(result || "")) return;
    handledReturn.current = true;
    const intent = savedIntent();
    try {
      sessionStorage.removeItem(intentKey);
    } catch {}
    history.replaceState(history.state, "", location.pathname + location.hash);
    if (!intent) return;
    loginIntent.current = intent;
    if (!boot.me || result === "failed") {
      setModal("login");
      if (result === "failed")
        setError("로그인을 마치지 못했어요. 다시 연결하거나 모임을 둘러볼 수 있어요.");
      return;
    }
    if (intent.action === "community") {
      go("community", intent.eventId);
      return;
    }
    if (intent.action === "orderCreate") {
      setOrderKind(orderTemplate(intent.recommendationId).kind);
      setModal("orderCreate");
      return;
    }
    if (intent.action === "interest") {
      const idea = activityIdea(intent.recommendationId);
      go("today");
      if (idea) void saveInterest(idea, true);
      return;
    }
    if (intent.action === "create") {
      if (boot.greetingEnabled) setModal("create");
      return;
    }
    if (intent.action === "join") {
      const event = [...boot.events, ...boot.mine].find((e) => e.id === intent.eventId);
      if (event) {
        if (boot.mine.some((m) => m.id === event.id) && !event.order) openRoom(event.id);
        else {
          setDetail(event);
          setModal(event.order ? "orderReserve" : "join");
        }
        return;
      }
      setError("선택했던 모임의 모집이 끝났어요. 다른 모임을 둘러보세요.");
      go("today");
      return;
    }
    go("profile");
  }, [boot, config.identityPending]);
  async function perform<T = Record<string, unknown>>(
    op: string,
    data: Record<string, unknown>,
  ): Promise<T | null> {
    if (writing.current) return null;
    writing.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await communityApi<T>(op, data);
      void refreshBoot(true);
      if (active.current) void refreshRoom(active.current, true);
      return result;
    } catch (e) {
      setError(e instanceof Error ? e.message : "요청을 다시 확인해 주세요.");
      if (e instanceof CommunityError && e.status === 401) {
        setExpired(true);
        loginIntent.current = {
          action:
            op === "order.create"
              ? "orderCreate"
              : op === "order.reserve" || op === "event.join"
                ? "join"
                : "profile",
          eventId: detail?.id,
          recommendationId: orderKind,
          expiresAt: Date.now() + 600000,
        };
        setModal("login");
      }
      return null;
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }
  async function saveInterest(idea: ActivityIdea, interested: boolean) {
    if (!me) {
      loginIntent.current = {
        action: "interest",
        recommendationId: idea.id,
        expiresAt: Date.now() + 600000,
      };
      showModal("login");
      return;
    }
    const result = await perform<{ activityInterests: string[] }>("interest.set", {
      activity: idea.activity,
      interested,
    });
    if (result)
      setBoot((current) =>
        current?.me
          ? { ...current, me: { ...current.me, activityInterests: result.activityInterests } }
          : current,
      );
  }
  async function join(persona: ParticipationPersona) {
    if (!detail) return false;
    const result = await perform<{ id: string }>("event.join", {
      gatheringId: detail.id,
      persona,
      plan: { mode: "self" },
    });
    if (!result) return false;
    openRoom(result.id);
    setNotice("참여했어요. 대기실에서 인사를 나눠요.");
    return true;
  }
  useEffect(() => {
    if (!pendingMeet.current || !boot) return;
    const event =
      boot.events.find((e) => e.id === pendingMeet.current) ||
      boot.mine.find((e) => e.id === pendingMeet.current);
    pendingMeet.current = "";
    if (event) details(event);
    else setNotice("모임이 끝났거나 찾을 수 없어요.");
  }, [boot]); // eslint-disable-line react-hooks/exhaustive-deps
  const unread = readAll ? 0 : me?.unread || 0;
  useEffect(() => {
    setReadAll(false);
  }, [me?.unread]);
  function details(event: CommunityEvent) {
    setDetail(event);
    showModal(event.order ? "orderDetails" : "details");
  }
  function openVerify() {
    setWorkplace(me?.workplace || "");
    showModal("verify");
  }
  useEffect(() => {
    if (!detail?.order || !boot) return;
    const updated = [...boot.events, ...boot.mine].find((e) => e.id === detail.id);
    if (updated) setDetail(updated);
  }, [boot]);
  const interests = me?.activityInterests || [];
  const selectedMeetings = [
    ...(boot?.mine || []),
    ...(!calendarDate && myTab === "past" ? boot?.cancelledMine || [] : []),
  ]
    .filter((event) =>
      calendarDate
        ? event.date === calendarDate
        : event.status === "cancelled"
          ? myTab === "past"
          : Date.parse(event.endsAt) > Date.now() === (myTab === "next"),
    )
    .sort(
      (a, b) => (myTab === "next" ? 1 : -1) * (Date.parse(a.startsAt) - Date.parse(b.startsAt)),
    );
  const homeEvents = [...(boot?.events || [])]
    .filter((event) =>
      matchesHomeSearch(homeQuery, [
        event.title,
        event.activity,
        event.meetingPoint,
        event.description,
        event.order?.item || "",
        event.order?.supplier || "",
      ]),
    )
    .sort(
      (a, b) => Number(interests.includes(b.activity)) - Number(interests.includes(a.activity)),
    );
  const homeMeetings = homeEvents
    .filter((event) => !event.order && Date.parse(event.endsAt) > Date.now())
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
    .slice(0, 4);
  const detailEntry = meetingEntryState(
    !!boot?.mine.some((e) => e.id === detail?.id),
    detail?.count || 0,
    detail?.capacity || 0,
    !!detail?.isExample,
  );
  const nextMeeting = nextHomeMeeting(boot?.mine || []);
  const titles: Record<Screen, string> = {
    community: "커뮤니티",
    today: "함께 주문",
    map: "모임 지도",
    evening: "내 어울렁",
    room: "어울렁 대기실",
    ride: "함께 귀가",
    chat: "대화방",
    profile: "내 정보",
    admin: "운영 관리",
    privacy: "개인정보 처리방침",
    terms: "이용약관",
  };
  const rideDetail = page === "ride" && !!selected;
  const showMobileBack =
    page !== "community" && page !== "evening" && (page !== "ride" || rideDetail);
  const roomData = room?.event.id === selected ? room : null;
  // Orders have no ride home; they are listed and opened only as order rooms.
  const listed = page === "ride" ? (boot?.mine || []).filter((e) => !e.order) : boot?.mine || [];
  const nextRide =
    page === "ride"
      ? [...listed]
          .filter((e) => Date.parse(e.endsAt) > Date.now() - 6 * 3600000)
          .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0]
      : undefined;
  const previewRide =
    page === "ride" && !nextRide
      ? [...(boot?.events || [])]
          .filter(
            (e) =>
              !e.order && parsePublicPlace(e.meetingLocation) && Date.parse(e.endsAt) > Date.now(),
          )
          .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0]
      : undefined;
  const roomEntryEvent = boot?.events.find((event) => event.id === selected);
  const chatUnread = (selected && boot?.mine.find((e) => e.id === selected)?.unread) || 0;
  const chatReadFlight = useRef(0);
  // Opening or watching the 대화 tab marks the room read (at most every 2s), then refreshes the badges.
  const markChatRead = useCallback(() => {
    if (!selected || Date.now() - chatReadFlight.current < 2000) return;
    chatReadFlight.current = Date.now();
    void communityApi("chat.read", { gatheringId: selected })
      .then(() => refreshBoot(true))
      .catch(() => undefined);
  }, [selected, refreshBoot]);
  const roomProps =
    roomData && me
      ? {
          room: roomData,
          user: me,
          busy,
          onEditDrop: () => showModal("drop"),
          onVerify: openVerify,
          onRide: async (id: string, step: "depart" | "arrive") => {
            const ok = await perform<{ awarded?: number }>(
              step === "depart" ? "ride.depart" : "ride.arrive",
              { gatheringId: roomData.event.id, proposalId: id },
            );
            if (ok)
              setNotice(
                step === "depart"
                  ? "출발을 기록했어요. 조심히 가요."
                  : ok.awarded
                    ? "도착을 확인했어요. 운전한 이웃에게 포도송이 " +
                      ok.awarded +
                      "송이를 드렸어요."
                    : "도착을 확인했어요.",
              );
          },
          onEdit: () => showModal("plan"),
          onPropose: async (id: string) => {
            const ok = await perform<{ status?: string }>("proposal.create", {
              gatheringId: roomData.event.id,
              peerId: id,
            });
            if (ok) {
              go("ride", roomData.event.id);
              setNotice(
                ok.status === "accepted"
                  ? "양쪽이 확인했어요. 출발 시간과 장소를 함께 확인해 주세요."
                  : "귀가 제안을 보냈어요. 상대가 확인하면 함께 갈 사람이 정해져요.",
              );
            }
          },
          onRespond: async (id: string, decision: "accept" | "decline" | "cancel") => {
            const ok = await perform<{ status?: string }>("proposal.respond", {
              gatheringId: roomData.event.id,
              proposalId: id,
              decision,
            });
            if (ok)
              setNotice(
                decision === "accept"
                  ? ok.status === "accepted"
                    ? "양쪽이 확인했어요. 출발 시간과 장소를 함께 확인해 주세요."
                    : "내 확인을 저장했어요. 상대의 확인을 기다려요."
                  : "귀가 제안을 정리했어요.",
              );
          },
        }
      : null;
  return (
    <div
      className="app live-app"
      data-ambient={ambient.enabled ? "auto" : "default"}
      data-scene={ambient.scene || "default"}
      data-preview={ambient.preview ? "true" : undefined}
      data-period={ambient.period}
      data-weather={ambient.mood || "unknown"}
    >
      <aside className="sidebar">
        <a href="#today" className="logo" aria-label="어울렁더울렁 홈">
          <Brand />
        </a>
        <span className="town-label">
          <MapPin size={12} />
          옥천 청년 동네 모임
        </span>
        <nav className="desktop-nav" aria-label="주 메뉴">
          {menu.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={
                page === id ||
                (page === "map" && id === "today") ||
                (page === "room" && id === "evening")
                  ? "active"
                  : ""
              }
              onClick={() => go(id)}
            >
              <Icon size={19} />
              {label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          {me && (
            <button onClick={() => setShowInbox(true)} className="sidebar-notify">
              <span className="sidebar-bell">
                <Bell size={18} />
                {unread > 0 && <b>{unread > 9 ? "9+" : unread}</b>}
              </span>
              알림
            </button>
          )}
          {me?.role === "admin" && (
            <button onClick={() => go("admin")}>
              <Settings2 size={18} />
              운영 관리
            </button>
          )}
        </div>
        <p className="legal-links sidebar-legal">
          <a href="#terms">이용약관</a> · <a href="#privacy">개인정보 처리방침</a>
        </p>
      </aside>
      <div className="app-body">
        {page !== "today" && (
          <header className="topbar">
            <div className="web-appbar">
              <strong>{page === "chat" && roomData ? roomData.event.title : titles[page]}</strong>
            </div>
            <div className="native-appbar">
              {showMobileBack && (
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={
                    page === "chat"
                      ? "대기실로 돌아가기"
                      : rideDetail
                        ? "함께 귀가 목록으로 돌아가기"
                        : "홈으로 돌아가기"
                  }
                  onClick={() =>
                    page === "chat" && selected
                      ? openRoom(selected, "room")
                      : go(rideDetail ? "ride" : "today")
                  }
                >
                  <ChevronLeft size={25} />
                </button>
              )}
              <strong>{page === "chat" && roomData ? roomData.event.title : titles[page]}</strong>
            </div>
          </header>
        )}
        <WeatherPrecipitation scene={ambient.scene} />
        <main className="main" data-page={page}>
          {page !== "today" && <AmbientWeather value={ambient} />}
          {(error || bootError) && !modal && (
            <div className="live-global-error" role="alert" tabIndex={-1}>
              <p>{error || bootError}</p>
              <button
                className="text-link"
                onClick={() => {
                  setError("");
                  setBootError("");
                  void refreshBoot();
                  if (selected) void refreshRoom(selected);
                }}
              >
                다시 확인
              </button>
            </div>
          )}
          {notice && (
            <p className="live-notice" role="status">
              <span>{notice}</span>
            </p>
          )}
          {page === "today" && (
            <>
              <HomeIntro />
              <div className="home-tools">
                <label className="home-search">
                  <Search size={21} />
                  <span className="sr-only">모임과 함께 주문 검색</span>
                  <input
                    type="search"
                    placeholder="모임이나 함께 주문 찾기"
                    value={homeQuery}
                    onChange={(e) => setHomeQuery(e.target.value)}
                  />
                  {homeQuery && (
                    <button type="button" aria-label="검색 지우기" onClick={() => setHomeQuery("")}>
                      <X size={18} />
                    </button>
                  )}
                </label>
                {me && <NotificationBell unread={unread} onOpen={() => setShowInbox(true)} />}
              </div>
              <AmbientWeather value={ambient} />
              <div className="home-overview">
                <HomeHero
                  ready={!!boot}
                  count={boot?.events.length || 0}
                  next={nextMeeting}
                  record={boot?.participationRecords?.find(
                    (r) => r.gatheringId === nextMeeting?.id,
                  )}
                  onCreate={() => begin("orderCreate", undefined, "split")}
                  onMeet={() => begin("create")}
                  onNext={() => nextMeeting && openRoom(nextMeeting.id)}
                />
                <HomeDiscover
                  events={homeEvents}
                  joinedIds={(boot?.mine || []).map((e) => e.id)}
                  onMeet={() => begin("create")}
                  onOpen={(event) =>
                    (boot?.mine || []).some((e) => e.id === event.id)
                      ? openRoom(event.id)
                      : details(event)
                  }
                />
              </div>
            </>
          )}
          {page === "community" && (
            <CommunityHub
              meetings={(boot?.mine || []).filter(
                (e) =>
                  !e.order &&
                  !e.isExample &&
                  Date.parse(e.startsAt) <= Date.now() &&
                  Date.now() - Date.parse(e.startsAt) < 30 * 86400000,
              )}
              coordination={{
                enabled: !!boot?.coordinationEnabled,
                greetingEnabled: !!boot?.greetingEnabled,
                mapsKey: config.mapsKey,
                onAttended: () => {
                  void refreshBoot(true);
                },
                onMeeting: (event, joined) => {
                  void refreshBoot(true);
                  if (joined) openRoom(event.id);
                  else details(event);
                },
              }}
              user={me}
              boardEnabled={!!boot?.boardEnabled}
              postId={selected}
              onPost={(id) => go("community", id || undefined)}
              onProposal={() => begin("create")}
              onLogin={() => {
                loginIntent.current = {
                  action: "community",
                  eventId: selected || undefined,
                  expiresAt: Date.now() + 600000,
                };
                showModal("login");
              }}
            />
          )}
          {page === "map" && (
            <section className="map-page">
              <div className="map-page-heading">
                <p>옥천에서 만나요</p>
                <h1>어디서 어울렁할까요?</h1>
              </div>
              <label ref={setMapSearch} className="home-search map-page-search">
                <Search size={21} />
                <span className="sr-only">지도에서 모임 검색</span>
                <input
                  type="search"
                  placeholder="모임이나 장소를 찾아요"
                  value={homeQuery}
                  onChange={(e) => setHomeQuery(e.target.value)}
                />
                {homeQuery && (
                  <button type="button" aria-label="검색 지우기" onClick={() => setHomeQuery("")}>
                    <X size={18} />
                  </button>
                )}
              </label>
              {!boot ? (
                <p role="status">모임을 불러오고 있어요…</p>
              ) : (
                <HomeMeetingMap
                  mapsKey={config.mapsKey}
                  events={homeEvents}
                  joinedIds={boot.mine.map((e) => e.id)}
                  onDetails={details}
                  onJoin={(event) =>
                    boot.mine.some((e) => e.id === event.id)
                      ? openRoom(event.id)
                      : begin("join", event)
                  }
                />
              )}
            </section>
          )}
          {page === "evening" && (
            <>
              <MyEoulleongHeader
                mine={boot?.mine || []}
                name={me ? me.lastPersona?.name || "어울렁 이웃" : undefined}
                grapes={me ? me.grapes || 0 : undefined}
                onOpen={(event) => openRoom(event.id)}
                avatar={
                  me?.lastPersona ? (
                    <FriendAvatar
                      tone={me.lastPersona.avatar}
                      accessory={me.lastPersona.accessory}
                    />
                  ) : undefined
                }
              >
                {!me && (
                  <button className="btn primary" onClick={() => begin("profile")}>
                    카카오로 연결하기
                    <ArrowRight size={16} />
                  </button>
                )}
              </MyEoulleongHeader>
              {me && (
                <NotificationBell
                  className="my-bell"
                  unread={unread}
                  onOpen={() => setShowInbox(true)}
                />
              )}
              <div className="my-tabs" role="tablist" aria-label="내 어울렁 보기">
                {(
                  [
                    ["next", "다가오는"],
                    ["past", "지난"],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    role="tab"
                    aria-selected={myTab === k}
                    onClick={() => {
                      setMyTab(k);
                      setCalendarDate(null);
                    }}
                  >
                    {label}
                    <span>
                      {(boot?.mine || []).filter(
                        (e) => Date.parse(e.endsAt) > Date.now() === (k === "next"),
                      ).length + (k === "past" ? boot?.cancelledMine?.length || 0 : 0)}
                    </span>
                  </button>
                ))}
              </div>
              <GatheringCalendar
                records={boot?.participationRecords || []}
                events={boot?.mine || []}
                selected={calendarDate}
                onSelect={setCalendarDate}
              />
              {me && (
                <>
                  {calendarDate && (
                    <div className="calendar-filter-heading">
                      <h2>{dateText(calendarDate)} 어울렁</h2>
                      <button className="text-link" onClick={() => setCalendarDate(null)}>
                        전체 보기
                      </button>
                    </div>
                  )}
                  {selectedMeetings.length ? (
                    <div className="live-event-grid is-compact">
                      {selectedMeetings.map((event) => (
                        <EventCard
                          key={event.id}
                          event={event}
                          joined
                          record={boot?.participationRecords?.find(
                            (r) => r.gatheringId === event.id,
                          )}
                          onReflect={() => {
                            setReflectionEvent(event);
                            showModal("reflection");
                          }}
                          onRecap={
                            boot?.boardEnabled &&
                            !event.isExample &&
                            !event.order &&
                            event.status === "open" &&
                            Date.parse(event.startsAt) <= Date.now()
                              ? () => {
                                  go("community");
                                  setTimeout(
                                    () =>
                                      window.dispatchEvent(
                                        new CustomEvent("eoulleong:compose", {
                                          detail: { recap: event.id },
                                        }),
                                      ),
                                    120,
                                  );
                                }
                              : undefined
                          }
                          onOpen={() => openRoom(event.id)}
                        />
                      ))}
                    </div>
                  ) : calendarDate ? (
                    <p className="calendar-day-empty">이날 참여한 어울렁이 없어요.</p>
                  ) : null}
                </>
              )}
              {me && (
                <section className="my-settings" aria-label="내 정보">
                  <h2>내 정보</h2>
                  <ul>
                    <PushToggle publicKey={config.pushKey || ""} onNotice={setNotice} />
                    <li>
                      <button type="button" onClick={() => showModal("drop")}>
                        <span>내릴 곳</span>
                        <em>{me.dropPoint ? me.dropPoint.name : "저장하기"}</em>
                        <ChevronRight size={18} />
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        disabled={me.verification === "pending" || me.verification === "verified"}
                        onClick={openVerify}
                      >
                        <span>운영자 확인</span>
                        <em>
                          {
                            (
                              {
                                none: "요청하기",
                                pending: "검토 중",
                                verified: "확인 완료",
                                rejected: "다시 요청하기",
                              } as const
                            )[me.verification]
                          }
                        </em>
                        {me.verification !== "pending" && me.verification !== "verified" && (
                          <ChevronRight size={18} />
                        )}
                      </button>
                    </li>
                    <li>
                      <div>
                        <span>카카오 계정</span>
                        <em>연결됨</em>
                      </div>
                    </li>
                    <li>
                      <button type="button" onClick={() => setShowBlocked(true)}>
                        <span>차단한 이웃</span>
                        <ChevronRight size={18} />
                      </button>
                    </li>
                    {me.role === "admin" && (
                      <li>
                        <button type="button" onClick={() => go("admin")}>
                          <span>운영 관리</span>
                          <em>신고·참여자 확인</em>
                          <ChevronRight size={18} />
                        </button>
                      </li>
                    )}
                    <li>
                      <a href="#terms">
                        <span>이용약관</span>
                        <ChevronRight size={18} />
                      </a>
                    </li>
                    <li>
                      <a href="#privacy">
                        <span>개인정보 처리방침</span>
                        <ChevronRight size={18} />
                      </a>
                    </li>
                    <li>
                      <button
                        type="button"
                        className="is-quiet"
                        onClick={async () => {
                          try {
                            const r = await fetch("/api/logout", { method: "POST" });
                            if (!r.ok) throw Error();
                            location.assign("/");
                          } catch {
                            setError("로그아웃하지 못했어요. 다시 시도해 주세요.");
                          }
                        }}
                      >
                        <span>로그아웃</span>
                      </button>
                    </li>
                  </ul>
                </section>
              )}
              <HomeIntro manual />
            </>
          )}
          {page === "ride" && (
            <PageScene
              compact
              title="함께 귀가"
              speech={
                roomData?.me.plan.mode === "self"
                  ? "오늘은 따로 가요"
                  : roomData?.proposals.some((p) => p.status === "accepted")
                    ? "같이 돌아가요!"
                    : "같이 돌아갈까요?"
              }
              character={
                <RideRoute
                  from={roomData?.event.meetingPoint || "옥천"}
                  to={
                    roomData && roomData.me.plan.mode !== "self" && roomData.me.plan.area
                      ? roomData.me.plan.area
                      : "우리 동네"
                  }
                  character={
                    roomData && me ? (
                      <FriendAvatar
                        tone={roomData.me.persona.avatar}
                        accessory={roomData.me.persona.accessory}
                      />
                    ) : undefined
                  }
                />
              }
            >
              {!selected && !boot?.mine.length && (
                <button className="btn primary" onClick={() => go("today")}>
                  모임 둘러보기
                  <ArrowRight size={16} />
                </button>
              )}
            </PageScene>
          )}
          {(page === "room" || page === "ride" || page === "chat") &&
            (!selected ? (
              <>
                {page === "room" && <h1 className="live-page-title">대기실로 모여요</h1>}
                {page === "ride" ? (
                  nextRide ? (
                    <RideLanding
                      mapsKey={config.mapsKey}
                      event={nextRide}
                      joined
                      dropPoint={me?.dropPoint}
                      onEditDrop={() => (me ? showModal("drop") : begin("profile"))}
                      onOpen={() => openRoom(nextRide.id, "ride")}
                    />
                  ) : previewRide ? (
                    <>
                      <RideLanding
                        mapsKey={config.mapsKey}
                        event={previewRide}
                        joined={false}
                        dropPoint={me?.dropPoint}
                        onEditDrop={() => (me ? showModal("drop") : begin("profile"))}
                        onOpen={() => details(previewRide)}
                      />
                      <button type="button" className="ride-map-entry" onClick={() => go("map")}>
                        <MapPin size={22} />
                        <span>다른 모임도 지도에서 보기</span>
                        <ArrowRight size={18} />
                      </button>
                    </>
                  ) : (
                    <TeongEmpty
                      line="같이 돌아갈 모임이 없어요"
                      prop={<CarArt size={46} />}
                      primary
                      action="모임 둘러보기"
                      onAction={() => go("today")}
                    />
                  )
                ) : (
                  <button type="button" className="ride-map-entry" onClick={() => go("map")}>
                    <MapPin size={22} />
                    <span>지도에서 어울렁 찾기</span>
                    <ArrowRight size={18} />
                  </button>
                )}
                {page === "ride" && listed.length > 1 && (
                  <h2 className="ride-landing-others">다른 모임의 귀가</h2>
                )}
                {(page === "ride" ? listed.filter((e) => e.id !== nextRide?.id) : listed).length ? (
                  <div className="live-event-grid">
                    {(page === "ride" ? listed.filter((e) => e.id !== nextRide?.id) : listed).map(
                      (event) => (
                        <EventCard
                          key={event.id}
                          event={event}
                          joined
                          entryLabel={page === "ride" ? "귀가 확인" : undefined}
                          onOpen={() => openRoom(event.id, page)}
                        />
                      ),
                    )}
                  </div>
                ) : page === "room" ? (
                  <TeongEmpty
                    line="아직 참여한 모임이 없어요"
                    prop={<GrapeArt size={40} />}
                    primary
                    action="모임 둘러보기"
                    onAction={() => go("today")}
                  />
                ) : null}
              </>
            ) : !roomData || !me ? (
              <section className="live-loading">
                <MessageCircle size={28} />
                <p>{roomError || "대기실을 불러오고 있어요…"}</p>
                {roomError && (
                  <div className="room-access-actions">
                    {roomEntryEvent ? (
                      <button className="btn primary" onClick={() => details(roomEntryEvent)}>
                        모임 정보 보기
                        <ArrowRight size={16} />
                      </button>
                    ) : (
                      <button
                        className="btn outlined"
                        onClick={() => (me ? void refreshRoom(selected) : begin("profile"))}
                      >
                        {me ? "다시 불러오기" : "카카오로 연결하기"}
                      </button>
                    )}
                    <button className="text-link" onClick={() => go("today")}>
                      다른 모임 둘러보기
                      <ArrowRight size={16} />
                    </button>
                  </div>
                )}
              </section>
            ) : (
              <>
                {roomError && (
                  <div className="live-room-error" role="status">
                    <p>{roomError}</p>
                    <button className="text-link" onClick={() => void refreshRoom(selected, true)}>
                      다시 불러오기
                    </button>
                  </div>
                )}
                {page === "room" && (
                  <button
                    type="button"
                    className="text-link room-map-entry"
                    onClick={() => go("map")}
                  >
                    <MapPin size={17} />
                    모임 지도 보기
                    <ArrowRight size={15} />
                  </button>
                )}
                <div ref={setRoomHeading} className="live-room-heading">
                  <div>
                    {roomData.event.order?.scheduleTbd ? (
                      <span className="tbd-chip">
                        <CalendarClock size={13} />
                        날짜 미정
                      </span>
                    ) : (
                      <span>{`${dateText(roomData.event.date)} · ${roomData.event.start}`}</span>
                    )}
                    <h1>{roomData.event.title}</h1>
                    <p>
                      <MapPin size={16} />
                      {roomData.event.meetingPoint}
                    </p>
                  </div>
                  <div className="live-room-switch">
                    <button
                      className={page === "room" ? "active" : ""}
                      onClick={() => openRoom(selected, "room")}
                    >
                      <Users size={17} />
                      대기실
                    </button>
                    <button
                      className={page === "chat" ? "active" : ""}
                      onClick={() => openRoom(selected, "chat")}
                    >
                      <MessageCircle size={17} />
                      대화
                      {page !== "chat" && chatUnread > 0 && (
                        <span className="chat-badge">{chatUnread > 99 ? "99+" : chatUnread}</span>
                      )}
                    </button>
                    {!roomData.event.order && (
                      <button
                        className={page === "ride" ? "active" : ""}
                        onClick={() => openRoom(selected, "ride")}
                      >
                        <Car size={17} />
                        함께 귀가
                      </button>
                    )}
                  </div>
                </div>
                {page === "room" && roomData.event.order && (
                  <section className="order-room-summary">
                    <OrderSummary event={roomData.event} compact />
                    {!!roomData.event.order.notes?.length && (
                      <ul className="order-notes" aria-label="신청한 사람들의 옵션">
                        {roomData.event.order.notes.map((n, i) => (
                          <li key={i}>
                            <strong>{n.name}</strong>
                            <span>
                              {itemsText(roomData.event.order!, n.items) ||
                                `${n.quantity}${roomData.event.order!.unit}`}
                            </span>
                            {n.note && <em>{n.note}</em>}
                          </li>
                        ))}
                      </ul>
                    )}
                    {hasMenu(roomData.event.order) && !!roomData.event.order.notes?.length && (
                      <p className="order-menu-totals">
                        <b>메뉴별 합계</b>
                        {roomData.event.order
                          .options!.map(
                            (o, i) =>
                              `${o.name} ${roomData.event.order!.notes!.reduce((n, r) => n + (r.items?.[i] || 0), 0)}`,
                          )
                          .join(" · ")}
                      </p>
                    )}
                    {roomData.event.order.isHost && roomData.event.order.scheduleTbd && (
                      <OrderSchedule
                        busy={busy}
                        onSave={async (startsAt, endsAt) => {
                          const ok = await perform("order.schedule", {
                            gatheringId: roomData.event.id,
                            startsAt,
                            endsAt,
                          });
                          if (ok) setNotice("받는 날짜를 정했어요. 참여한 사람들에게 보여요.");
                          return !!ok;
                        }}
                      />
                    )}
                    <button className="text-link" onClick={() => details(roomData.event)}>
                      내 수량·진행 조건 확인
                      <ArrowRight size={16} />
                    </button>
                  </section>
                )}
                {page === "room" ? (
                  <div className="live-room-layout">
                    <section className="live-room-people">
                      <div className="section-title">
                        <h2>함께할 사람들</h2>
                        <span>
                          {roomData.event.order
                            ? `${roomData.members.length}명`
                            : `${roomData.members.length}/${roomData.event.capacity}명`}
                        </span>
                      </div>
                      <div className="live-member-scene">
                        {roomData.members.map((member) => {
                          const inner = (
                            <>
                              <FriendAvatar
                                tone={member.avatar}
                                accessory={member.accessory}
                                className="character-roam"
                              />
                              <strong>{member.name}</strong>
                              <small>{member.isMe ? "나" : member.isHost ? "모임지기" : ""}</small>
                              {member.intro && <p>{member.intro}</p>}
                            </>
                          );
                          return member.isMe ? (
                            <div className="is-me" key={member.id}>
                              {inner}
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="member-tap"
                              key={member.id}
                              aria-label={`${member.name} 신고·차단`}
                              onClick={() =>
                                setMemberAction({
                                  id: member.id,
                                  name: member.name,
                                  avatar: member.avatar,
                                  accessory: member.accessory,
                                })
                              }
                            >
                              {inner}
                            </button>
                          );
                        })}
                      </div>
                      <MeetHello
                        persona={roomData.me.persona}
                        nickname={roomData.me.persona.name}
                        event={roomData.event}
                      />
                      <ul className="room-info" aria-label="이번 모임의 나">
                        <li>
                          <button type="button" onClick={() => showModal("persona")}>
                            <span>이번 이름·소개</span>
                            <em>{roomData.me.persona.name}</em>
                            <ChevronRight size={18} />
                          </button>
                        </li>
                        {!roomData.event.order && (
                          <li>
                            <button type="button" onClick={() => openRoom(selected, "ride")}>
                              <span>돌아가는 길</span>
                              <em>
                                {roomData.me.plan.mode === "self"
                                  ? "따로 귀가"
                                  : `${roomData.me.plan.area} · ${roomData.me.plan.time}`}
                              </em>
                              <ChevronRight size={18} />
                            </button>
                          </li>
                        )}
                      </ul>
                      <MeetingMap
                        mapsKey={config.mapsKey}
                        name={roomData.event.meetingPoint}
                        place={roomData.event.meetingLocation}
                      />
                      <PlaceActions place={parsePublicPlace(roomData.event.meetingLocation)} />
                      {!roomData.event.order && (
                        <MeetingQuestions
                          event={roomData.event}
                          user={me || null}
                          onNeedLogin={() => showModal("login")}
                        />
                      )}
                      <button
                        className="text-link live-leave"
                        onClick={() => showModal(roomData.isHost ? "cancelEvent" : "leave")}
                      >
                        {roomData.isHost ? "모임 취소" : "참여 취소"}
                      </button>
                    </section>
                    <section className="live-chat" aria-label="대화방">
                      <div className="section-title">
                        <h2>만나기 전, 한마디</h2>
                      </div>
                      <button
                        type="button"
                        className="room-chat-entry"
                        onClick={() => openRoom(selected, "chat")}
                      >
                        <MessageCircle size={22} />
                        <span>
                          <strong>대화방</strong>
                          <small>
                            {roomData.messages.at(-1)
                              ? `${roomData.messages.at(-1)!.name}: ${roomData.messages.at(-1)!.body}`
                              : "첫 인사를 남겨 주세요"}
                          </small>
                        </span>
                        {chatUnread > 0 && (
                          <span className="chat-badge">{chatUnread > 99 ? "99+" : chatUnread}</span>
                        )}
                        <ArrowRight size={18} />
                      </button>
                    </section>
                  </div>
                ) : page === "chat" ? (
                  <KakaoChat
                    messages={roomData.messages}
                    activity={roomData.event.activity}
                    readAt={roomData.me.chatReadAt}
                    busy={busy}
                    error={error}
                    onSeen={markChatRead}
                    onSend={async (body, clientId) =>
                      !!(await perform("message.send", { gatheringId: selected, body, clientId }))
                    }
                    onDelete={async (messageId) =>
                      !!(await perform("message.delete", { gatheringId: selected, messageId }))
                    }
                  />
                ) : (
                  roomProps && <CommunityReturns {...roomProps} mapsKey={config.mapsKey} />
                )}
              </>
            ))}

          {page === "privacy" && <PrivacyPolicy />}
          {page === "terms" && <Terms />}
          {page === "admin" &&
            (me?.role === "admin" ? (
              <>
                <AdminReports />
                <section className="panel live-review">
                  <div className="section-title">
                    <h1>참여자 확인</h1>
                    <button className="text-link" onClick={() => void refreshQueue()}>
                      새로 확인
                    </button>
                  </div>
                  <p>실제로 확인한 내용과 방법을 기록해 주세요. 처리 내용은 기록으로 남아요.</p>
                  {queue.length ? (
                    queue.map((request) => (
                      <ReviewCard
                        key={request.id}
                        request={request}
                        busy={busy}
                        onReview={async (decision, note) => {
                          const ok = await perform("verification.review", {
                            userId: request.id,
                            decision,
                            note,
                          });
                          if (ok) void refreshQueue();
                        }}
                      />
                    ))
                  ) : (
                    <p>검토를 기다리는 요청이 없어요.</p>
                  )}
                </section>
              </>
            ) : (
              <Empty
                title="운영자만 볼 수 있는 화면이에요"
                body="참여한 모임은 내 어울렁에서 확인해 주세요."
                action="내 어울렁 보기"
                onClick={() => go("evening")}
              />
            ))}
          {me !== undefined && page === "today" && (
            <CreateSheet
              onMeet={() => begin("create")}
              onOrder={() => begin("orderCreate", undefined, "split")}
            />
          )}
        </main>
      </div>
      <div className={`mobile-dock-area${page === "chat" ? " is-chat" : ""}`}>
        <nav className="mobile-dock" aria-label="모바일 주 메뉴">
          <div className="mobile-dock-tabs">
            {menu
              .filter(({ id }) => id !== "evening")
              .map(({ id, mobile, icon: Icon }) => {
                const active = page === id || (page === "map" && id === "today");
                return (
                  <button
                    type="button"
                    key={id}
                    aria-current={active ? "page" : undefined}
                    className={`dock-tab dock-${id}${active ? " active" : ""}`}
                    onClick={() => go(id)}
                  >
                    <Icon size={23} aria-hidden="true" />
                    <span>{mobile}</span>
                  </button>
                );
              })}
          </div>
          {/* 내 어울렁 lives behind my own character, the round button at the end of the dock. */}
          <button
            type="button"
            aria-label="내 어울렁"
            aria-current={page === "evening" || page === "room" ? "page" : undefined}
            className={`dock-profile${page === "evening" || page === "room" ? " active" : ""}`}
            onClick={() => go("evening")}
          >
            <FriendAvatar
              tone={roomData?.me.persona.avatar || me?.lastPersona?.avatar}
              accessory={roomData?.me.persona.accessory || me?.lastPersona?.accessory}
            />
          </button>
        </nav>
      </div>
      {showInbox && (
        <NotificationInbox onClose={() => setShowInbox(false)} onRead={() => setReadAll(true)} />
      )}
      {reportTarget && (
        <ReportSheet
          target={reportTarget}
          onClose={() => setReportTarget(null)}
          onDone={(message) => {
            setReportTarget(null);
            setNotice(message);
          }}
        />
      )}
      {memberAction && (
        <MemberActions
          member={memberAction}
          onClose={() => setMemberAction(null)}
          onDone={(message) => {
            setMemberAction(null);
            setNotice(message);
            if (selected) void refreshRoom(selected, true);
          }}
        />
      )}
      {showBlocked && (
        <BlockedList
          onClose={() => {
            setShowBlocked(false);
            if (selected) void refreshRoom(selected, true);
          }}
        />
      )}
      {modal === "recap" && me && recapEvent && (
        <PostEditor
          key={recapEvent.id}
          user={me}
          category="story"
          initial={null}
          recap={recapEvent}
          onClose={() => setModal(null)}
          onSaved={(id) => {
            try {
              sessionStorage.setItem("eoulleong-community-view-v2", "feed");
            } catch {}
            go("community", id);
          }}
        />
      )}
      {modal === "reflection" &&
        reflectionEvent &&
        boot?.participationRecords?.find((r) => r.gatheringId === reflectionEvent.id) && (
          <Modal
            title="이번 어울렁, 어땠어요?"
            onClose={() => {
              if (!busy) setModal(null);
            }}
          >
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <MeetingReflection
              key={reflectionEvent.id}
              event={reflectionEvent}
              record={boot.participationRecords.find((r) => r.gatheringId === reflectionEvent.id)!}
              busy={busy}
              onSave={async (feeling) => {
                const result = await perform<{ participationRecord: ParticipationRecord }>(
                  "reflection.set",
                  { gatheringId: reflectionEvent.id, feeling },
                );
                if (result) {
                  setBoot((previous) =>
                    previous
                      ? {
                          ...previous,
                          participationRecords: previous.participationRecords.map((r) =>
                            r.gatheringId === reflectionEvent.id ? result.participationRecord : r,
                          ),
                        }
                      : previous,
                  );
                  setModal(null);
                  setNotice(feeling ? "그날의 느낌을 저장했어요." : "기록을 지웠어요.");
                }
              }}
            />
          </Modal>
        )}
      {modal === "orderCreate" && me && (
        <Modal
          variant="guided"
          title="함께 주문 열기"
          onClose={() => {
            if (!busy) setModal(null);
          }}
        >
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {boot?.ordersEnabled ? (
            <OrderProposalChat
              kind={orderKind}
              user={me}
              busy={busy}
              mapsKey={config.mapsKey}
              onSubmit={async (data) => {
                const result = await perform<{ id: string }>("order.create", data);
                if (!result) return false;
                openRoom(result.id);
                setNotice("제안을 열었어요. 내 주문은 수량 신청에서 따로 추가해요.");
                return true;
              }}
            />
          ) : (
            <p>주문 신청 기능을 준비하고 있어요. 아직 제안을 저장할 수 없어요.</p>
          )}
        </Modal>
      )}
      {modal === "orderDetails" && detail?.order && (
        <Modal
          variant="guided"
          title="함께 주문"
          onClose={() => {
            if (!busy) setModal(null);
          }}
        >
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <OrderDetails
            event={detail}
            busy={busy}
            enabled={!!boot?.ordersEnabled}
            isHost={!!detail.order.isHost}
            onReserve={() => begin("join", detail)}
            onRoom={() => openRoom(detail.id)}
            onWithdraw={async () => {
              const result = await perform("order.withdraw", { gatheringId: detail.id });
              if (result) {
                setModal(null);
                setNotice("내 수량 신청을 취소했어요.");
              }
            }}
            onConfirm={async () => {
              const result = await perform("order.confirm", {
                gatheringId: detail.id,
                supplierAgreed: true,
              });
              if (result) {
                setModal(null);
                setNotice("진행을 확정했어요. 대화에 이용 안내를 남겨 주세요.");
              }
            }}
          />
        </Modal>
      )}
      {modal === "drop" && me && (
        <Modal
          variant="guided"
          title="내릴 곳"
          onClose={() => {
            if (!busy) setModal(null);
          }}
        >
          <div className="guided-body">
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <DropPointForm
              mapsKey={config.mapsKey}
              value={me.dropPoint}
              busy={busy}
              onSave={async (data) => {
                const ok = await perform("drop.set", { ...data, consent: true });
                if (ok) {
                  setModal(null);
                  setNotice("내릴 곳을 저장했어요. 운전자에게는 지도 핀으로만 보여요.");
                }
                return !!ok;
              }}
              onClear={async () => {
                const ok = await perform("drop.clear", {});
                if (ok) {
                  setModal(null);
                  setNotice("저장한 내릴 곳을 지웠어요.");
                }
                return !!ok;
              }}
            />
          </div>
        </Modal>
      )}
      {modal === "orderReserve" && detail?.order && me && (
        <Modal
          variant="guided"
          title="함께 주문 신청"
          onClose={() => {
            if (!busy) setModal(null);
          }}
        >
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <ReserveOrderForm
            event={detail}
            user={me}
            busy={busy}
            onSubmit={async (quantity, persona, note, items) => {
              const result = await perform<{ id: string }>("order.reserve", {
                gatheringId: detail.id,
                quantity,
                items,
                note,
                persona,
                plan: { mode: "self", area: "", time: "", gender: "", sameGender: false, seats: 0 },
              });
              if (!result) return false;
              openRoom(result.id);
              setNotice("수량을 신청했어요. 진행 상태는 대기실에서 확인해요.");
              return true;
            }}
          />
        </Modal>
      )}
      {modal === "login" && (
        <Modal title="참여할 때, 카카오로 간단히" onClose={() => setModal(null)}>
          <div className="participation-login-art">
            <FriendAvatar />
          </div>
          <p className="participation-login-copy">모임 참여와 대화가 내 계정에 저장돼요.</p>
          {error && (
            <p className="form-error" tabIndex={-1} role="alert">
              {error}
            </p>
          )}
          <KakaoAccount config={config} user={null} onBeforeLogin={beforeLogin} />
        </Modal>
      )}
      {modal === "details" && detail && (
        <Modal variant="guided" title="이번 어울렁" onClose={() => setModal(null)}>
          <MeetingGuidedDetails
            event={detail}
            mapsKey={config.mapsKey}
            entry={detailEntry}
            onJoin={() => begin("join", detail)}
            user={me || null}
            onNeedLogin={() => showModal("login")}
            events={boot?.events || []}
            onOpen={details}
            onCreate={() => begin("create")}
          />
        </Modal>
      )}
      {modal === "join" && detail && me && (
        <Modal
          variant="guided"
          title="이번 어울렁 참여하기"
          onClose={() => {
            if (!busy) setModal(null);
          }}
        >
          {error && (
            <p className="form-error" tabIndex={-1} role="alert">
              {error}
            </p>
          )}
          <LiveParticipation event={detail} user={me} busy={busy} onSubmit={join} />
        </Modal>
      )}
      {modal === "create" && me && boot?.greetingEnabled && (
        <ProposalChat
          user={me}
          onClose={() => setModal(null)}
          onSaved={(id) => go("community", id)}
        />
      )}
      {modal === "persona" && roomData && (
        <Modal title="이번 어울렁의 나" onClose={() => setModal(null)}>
          {error && (
            <p className="form-error" tabIndex={-1} role="alert">
              {error}
            </p>
          )}
          <EditPersona
            room={roomData}
            busy={busy}
            onSave={async (persona, card) => {
              const ok = await perform("persona.update", { gatheringId: selected, persona, card });
              if (ok) setModal(null);
              return !!ok;
            }}
          />
        </Modal>
      )}
      {modal === "plan" && roomData && (
        <Modal title="돌아가는 길" onClose={() => setModal(null)}>
          {error && (
            <p className="form-error" tabIndex={-1} role="alert">
              {error}
            </p>
          )}
          <EditReturnPlan
            knownGender={me?.gender || ""}
            event={roomData.event}
            initial={roomData.me.plan}
            busy={busy}
            onSave={async (plan) => {
              const ok = await perform("plan.update", { gatheringId: selected, plan });
              if (ok) {
                setModal(null);
                setNotice("귀가 조건을 저장했어요. 기존 제안과 수락은 다시 확인해요.");
              }
              return !!ok;
            }}
          />
        </Modal>
      )}
      {modal === "verify" && me && (
        <Modal title="운영자 확인 요청" onClose={() => setModal(null)}>
          <form
            className="profile-form"
            onSubmit={async (e: FormEvent) => {
              e.preventDefault();
              const ok = await perform("verification.request", { workplace });
              if (ok) {
                setModal(null);
                setNotice("확인 요청을 보냈어요. 운영자의 검토를 기다려 주세요.");
              }
            }}
          >
            <p>
              함께 귀가하기 전 운영자가 참여 정보를 확인해요. 근무처는 다른 참여자에게 보이지
              않아요.
            </p>
            <label>
              근무처
              <input
                name="workplace"
                required
                minLength={2}
                maxLength={80}
                placeholder="예: 옥천군청, ○○병원"
                value={workplace}
                onChange={(e) => setWorkplace(e.target.value)}
              />
            </label>
            {error && (
              <p className="form-error" tabIndex={-1} role="alert">
                {error}
              </p>
            )}
            <DisabledHint
              reason={!busy && workplace.trim().length < 2 && "근무처를 두 글자 이상 적어 주세요."}
            />
            <button className="btn primary full" disabled={busy || workplace.trim().length < 2}>
              확인 요청하기
              <ShieldCheck size={16} />
            </button>
          </form>
        </Modal>
      )}
      {(modal === "leave" || modal === "cancelEvent") && roomData && (
        <Modal
          title={modal === "cancelEvent" ? "어울렁을 취소할까요?" : "이번 참여를 취소할까요?"}
          onClose={() => setModal(null)}
        >
          <p className="modal-description">
            {modal === "cancelEvent"
              ? "모든 참여자에게 취소가 반영되고 귀가 제안도 취소돼요."
              : "내 귀가 제안과 연결도 함께 취소돼요."}
          </p>
          {error && (
            <p className="form-error" tabIndex={-1} role="alert">
              {error}
            </p>
          )}
          <div className="button-row">
            <button className="btn outlined" onClick={() => setModal(null)}>
              유지하기
            </button>
            <button
              className="btn danger"
              disabled={busy}
              onClick={async () => {
                if (
                  await perform(modal === "cancelEvent" ? "event.cancel" : "event.leave", {
                    gatheringId: roomData.event.id,
                  })
                ) {
                  go("today");
                  setNotice("취소했어요.");
                }
              }}
            >
              취소하기
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
function EditPersona({
  room,
  busy,
  onSave,
}: {
  room: CommunityRoom;
  busy: boolean;
  onSave: (p: ParticipationPersona, card: CommunityRoom["me"]["card"]) => Promise<boolean>;
}) {
  const [persona, setPersona] = useState(room.me.persona),
    [card, setCard] = useState(room.me.card);
  return (
    <form
      className="public-profile-form"
      onSubmit={(e) => {
        e.preventDefault();
        void onSave(persona, card);
      }}
    >
      <PersonaPicker value={persona} onChange={setPersona} />
      <label>
        나의 한마디
        <textarea
          name="public-intro"
          rows={3}
          placeholder="예: 보드게임 처음이지만 같이 배워봐요"
          maxLength={160}
          value={card.intro}
          onChange={(e) => setCard({ ...card, intro: e.target.value })}
        />
      </label>
      <label className="checkbox-row">
        <input
          type="checkbox"
          checked={card.visible}
          onChange={(e) => setCard({ ...card, visible: e.target.checked })}
        />
        같은 모임 참여자에게 한마디 공개
      </label>
      <button className="btn primary full" disabled={busy}>
        소개 저장하기
        <Check size={16} />
      </button>
    </form>
  );
}
function ReviewCard({
  request,
  busy,
  onReview,
}: {
  request: ReviewRequest;
  busy: boolean;
  onReview: (d: "verified" | "rejected", note: string) => Promise<void>;
}) {
  const [note, setNote] = useState("");
  return (
    <form
      className="live-review-card"
      onSubmit={(e) => {
        e.preventDefault();
        void onReview("verified", note);
      }}
    >
      <div>
        <strong>{request.name}</strong>
        <p>{request.workplace}</p>
      </div>
      <label>
        확인 방법과 메모
        <input
          required
          minLength={2}
          maxLength={300}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="실제로 확인한 방법을 적어 주세요"
        />
      </label>
      <div className="button-row">
        <button
          className="btn outlined"
          type="button"
          disabled={busy || note.trim().length < 2}
          onClick={() => void onReview("rejected", note)}
        >
          보완 요청
        </button>
        <button className="btn primary" disabled={busy || note.trim().length < 2}>
          확인 완료
        </button>
      </div>
    </form>
  );
}
