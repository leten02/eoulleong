// All app-wide state, data loading, polling and actions. Pages read what they need through useApp().
import { trackEvent } from "../lib/analytics";
import { orderTemplate, type OrderTemplateId } from "../orders/shared-orders";
import useMobileChrome from "./useMobileChrome";
import { useAmbientWeather } from "../home/AmbientWeather";
import { useState, useEffect, useRef, useCallback } from "react";
import { useSceneEdge } from "./scene-edge";
import { nextHomeMeeting, matchesHomeSearch, meetingEntryState } from "../home/home-state";
import { activityIdea, type ActivityIdea } from "../home/activity-ideas";
import { type KakaoConfig } from "../api/Kakao";
import { useReportRequests, type MemberTarget } from "../safety/Safety";
import { parsePublicPlace } from "../map/places";
import { communityApi, CommunityError } from "../api/community-api";
import type {
  CommunityBoot,
  CommunityEvent,
  CommunityRoom,
  ReviewRequest,
} from "../api/community-types";
import type { ParticipationPersona } from "../characters/persona";
import {
  Screen,
  Intent,
  intentKey,
  meetFromPath,
  navigate,
  onRouteChange,
  pathOf,
  route,
  savedIntent,
} from "./routing";
import { createContext, useContext } from "react";
import type { PodongiLook } from "../characters/look";
export default function useAppState(config: KakaoConfig) {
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
      | "officialDetails"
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
  const ownPath = useRef("");
  const [mapSearch, setMapSearch] = useState<HTMLLabelElement | null>(null);
  useSceneEdge(mapSearch, page === "map");
  // Only the map has a search box; a query typed there must not quietly filter home later.
  useEffect(() => {
    if (page !== "map") setHomeQuery("");
  }, [page]);
  const [roomHeading, setRoomHeading] = useState<HTMLDivElement | null>(null);
  useSceneEdge(roomHeading, page === "room" && room?.event.id === selected, 12, true);
  const [calendarDate, setCalendarDate] = useState<string | null>(null);
  const [myTab, setMyTab] = useState<"next" | "past">("next");
  const [showInbox, setShowInbox] = useState(false),
    [readAll, setReadAll] = useState(false);
  const pendingMeet = useRef(meetFromPath());
  // A /meet/<id> link tapped inside the app (e.g. a poll's meeting card) opens that meeting too.
  const [meetLink, setMeetLink] = useState(0);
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
          // Older clients ignore externalEvents; only this UI adds them to discovery.
          // External records have no participant counter. The adapter's zero is never shown;
          // every external card uses the published quota and the official application link.
          events: [
            ...next.events,
            ...(next.externalEvents || []).map((event) => ({ ...event, count: 0 })),
          ],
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
      // eslint-disable-next-line react-hooks/exhaustive-deps -- a request-counter ref, not a DOM node: bumping the live value cancels late replies.
      bootRequest.current++;
    };
  }, [refreshBoot]);
  useEffect(() => {
    if (page === "ride" && selected && room?.event.id === selected && room.event.order)
      go("room", selected);
  }, [page, selected, room]);
  useEffect(() => {
    let last = location.pathname;
    return onRouteChange(() => {
      // Back after closing a sheet keeps the same address; only a new address changes screens.
      if (location.pathname === last) return;
      last = location.pathname;
      const next = route();
      setPage(next.page);
      setSelected(next.id);
      setModal(null);
      setError("");
      if (location.pathname !== ownPath.current) setNotice("");
      ownPath.current = "";
      const meet = meetFromPath();
      if (meet) {
        pendingMeet.current = meet;
        setMeetLink((n) => n + 1);
      }
    });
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
      // eslint-disable-next-line react-hooks/exhaustive-deps -- a request-counter ref, not a DOM node: bumping the live value cancels late replies.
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
    ownPath.current = pathOf(next, id);
    navigate(ownPath.current);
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
  /** Log in, then come back to this event's detail (used by 같이 가요 on official programs). */
  function loginFor(eventId: string) {
    loginIntent.current = { action: "join", eventId, expiresAt: Date.now() + 600000 };
    showModal("login");
  }
  function begin(action: Intent["action"], event?: CommunityEvent, recommendation?: string) {
    if (event?.isExample || event?.external) {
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
    if (result === "success") trackEvent("login", { method: "kakao" });
    const intent = savedIntent();
    try {
      sessionStorage.removeItem(intentKey);
    } catch {}
    history.replaceState(history.state, "", location.pathname);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- resume the login intent once when boot arrives; the helpers are recreated every render.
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
    openRoom(result.id, "chat");
    setNotice("참여했어요. 먼저 인사해 보세요.");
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when boot arrives or a meet link is tapped; details() is recreated every render.
  }, [boot, meetLink]);
  const unread = readAll ? 0 : me?.unread || 0;
  useEffect(() => {
    setReadAll(false);
  }, [me?.unread]);
  function details(event: CommunityEvent) {
    setDetail(event);
    showModal(event.external ? "officialDetails" : event.order ? "orderDetails" : "details");
  }
  function openVerify() {
    setWorkplace(me?.workplace || "");
    showModal("verify");
  }
  useEffect(() => {
    if (!detail?.order || !boot) return;
    const updated = [...boot.events, ...boot.mine].find((e) => e.id === detail.id);
    if (updated) setDetail(updated);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh the open order sheet only when new boot data lands.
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
    today: "홈",
    map: "모임 지도",
    evening: "내 어울렁",
    room: "어울렁 대기실",
    ride: "함께 귀가",
    chat: "대화방",
    profile: "내 정보",
    admin: "운영 관리",
    privacy: "개인정보 처리방침",
    terms: "이용약관",
    feedback: "의견 보내기",
  };
  const rideDetail = page === "ride" && !!selected;
  // A post opened from the community feed (/community/<id>) goes back to the feed from the top bar.
  const postDetail = page === "community" && !!selected;
  const showMobileBack =
    (page !== "community" || postDetail) && page !== "evening" && (page !== "ride" || rideDetail);
  const roomData = room?.event.id === selected ? room : null;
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
  return {
    ambient,
    initial,
    page,
    setPage,
    selected,
    setSelected,
    boot,
    setBoot,
    room,
    setRoom,
    roomError,
    setRoomError,
    error,
    setError,
    bootError,
    setBootError,
    busy,
    setBusy,
    expired,
    setExpired,
    notice,
    setNotice,
    modal,
    setModal,
    detail,
    setDetail,
    orderKind,
    setOrderKind,
    recapEvent,
    setRecapEvent,
    reflectionEvent,
    setReflectionEvent,
    homeQuery,
    setHomeQuery,
    ownPath,
    mapSearch,
    setMapSearch,
    roomHeading,
    setRoomHeading,
    calendarDate,
    setCalendarDate,
    myTab,
    setMyTab,
    showInbox,
    setShowInbox,
    readAll,
    setReadAll,
    pendingMeet,
    reportTarget,
    setReportTarget,
    memberAction,
    setMemberAction,
    showBlocked,
    setShowBlocked,
    queue,
    setQueue,
    workplace,
    setWorkplace,
    active,
    bootRequest,
    roomRequest,
    writing,
    handledReturn,
    loginIntent,
    bootFlight,
    roomFlight,
    me,
    refreshBoot,
    refreshRoom,
    refreshQueue,
    go,
    openRoom,
    showModal,
    begin,
    loginFor,
    beforeLogin,
    perform,
    saveInterest,
    join,
    unread,
    details,
    openVerify,
    interests,
    selectedMeetings,
    homeEvents,
    homeMeetings,
    detailEntry,
    nextMeeting,
    titles,
    rideDetail,
    postDetail,
    showMobileBack,
    roomData,
    listed,
    nextRide,
    previewRide,
    roomEntryEvent,
    chatUnread,
    chatReadFlight,
    markChatRead,
    roomProps,
    config,
  };
}
export type AppState = ReturnType<typeof useAppState>;
export const AppContext = createContext<AppState | null>(null);
export function useApp() {
  const app = useContext(AppContext);
  if (!app) throw Error("useApp must be used inside AppContext");
  return app;
}

// My saved 포동이 꾸미기 look without its color, for pickers where the color is chosen per meeting.
export function useMyLook(): PodongiLook | null {
  const look = useContext(AppContext)?.me?.look;
  return look ? { ...look, tone: undefined } : null;
}
