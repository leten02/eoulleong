import { useState } from "react";
import { MapPin, Users } from "lucide-react";
import type { ReactNode } from "react";
import { GrapeArt, BasketArt } from "../ui/Illustrations";
import { gatheringImage } from "../meetings/planning";
import { orderTemplate } from "../orders/shared-orders";
import type { CommunityEvent } from "../api/community-types";
import TeongEmpty from "../ui/TeongEmpty";

const weekday = (date: string) =>
  new Intl.DateTimeFormat("ko-KR", { weekday: "short", timeZone: "Asia/Seoul" }).format(
    new Date(date + "T12:00:00+09:00"),
  );
const seatsLeft = (e: CommunityEvent) =>
  e.order ? Math.max(0, e.order.maximum - e.order.quantity) : Math.max(0, e.capacity - e.count);
const fill = (e: CommunityEvent) =>
  e.order ? e.order.quantity / Math.max(1, e.order.maximum) : e.count / Math.max(1, e.capacity);
const when = (e: CommunityEvent) =>
  e.order?.scheduleTbd ? "날짜 미정" : `${weekday(e.date)} ${e.start}`;
const image = (e: CommunityEvent) =>
  e.order ? orderTemplate(e.order.kind).image : gatheringImage(e);
const ORDER = "함께 주문";
const KINDS: [string, string, string][] = [
  ["같이 저녁 먹기", "밥", "/generated/cute-dinner.png"],
  ["같이 운동하기", "운동", "/generated/cute-exercise.svg"],
  ["보드게임 한 판", "보드게임", "/generated/cute-games.png"],
  ["동네 한 바퀴", "산책", "/generated/cute-walk.png"],
  ["커피와 수다", "커피", "/generated/cute-coffee.png"],
];

// Home answers "what shall we do": kinds first, then what is about to fill up, then everything open.
export default function HomeDiscover({
  events,
  joinedIds,
  onOpen,
  onMeet,
}: {
  events: CommunityEvent[];
  joinedIds: string[];
  onOpen: (event: CommunityEvent) => void;
  onMeet: () => void;
}) {
  const open = events.filter(
    (e) => e.status !== "cancelled" && Date.parse(e.endsAt) > Date.now() && seatsLeft(e) > 0,
  );
  const [kind, setKind] = useState<string>("all");
  const shown = open.filter(
    (e) => kind === "all" || (kind === ORDER ? !!e.order : !e.order && e.activity === kind),
  );
  const hot = shown
    .filter((e) => seatsLeft(e) <= 3 || fill(e) >= 0.5)
    .sort((a, b) => seatsLeft(a) - seatsLeft(b))
    .slice(0, 6);
  const rest = shown
    .filter((e) => !hot.includes(e))
    .sort(
      (a, b) =>
        Number(!!a.order?.scheduleTbd) - Number(!!b.order?.scheduleTbd) ||
        Date.parse(a.startsAt) - Date.parse(b.startsAt),
    );
  const circle = (id: string, label: string, face: string | ReactNode) => (
    <button
      key={id}
      type="button"
      aria-pressed={kind === id}
      onClick={() => setKind(kind === id && id !== "all" ? "all" : id)}
    >
      <span className={`kind-face${typeof face === "string" ? "" : " is-art"}`}>
        {typeof face === "string" ? <img src={face} alt="" /> : face}
      </span>
      <small>{label}</small>
    </button>
  );
  return (
    <section className="home-discover" aria-label="동네에서 할 일">
      <div className="discover-kinds" aria-label="종류">
        {circle("all", "전체", <GrapeArt size={34} />)}
        {KINDS.map(([k, label, img]) => circle(k, label, img))}
        {circle(ORDER, ORDER, <BasketArt size={34} />)}
      </div>
      {!shown.length ? (
        <div className="schedule-empty">
          <TeongEmpty
            compact
            line={
              kind === "all"
                ? "아직 열린 게 없어요"
                : `아직 열린 ${KINDS.find(([k]) => k === kind)?.[1] || ORDER} 모임이 없어요`
            }
            prop={<GrapeArt size={40} />}
            primary
            action={kind === "all" || kind === ORDER ? "첫 모임 열기" : "내가 먼저 열기"}
            onAction={onMeet}
          />
        </div>
      ) : (
        <>
          {hot.length > 0 && (
            <div className="discover-block">
              <h2>자리 얼마 안 남았어요</h2>
              <div className="hot-row">
                {hot.map((e) => (
                  <button key={e.id} type="button" className="hot-card" onClick={() => onOpen(e)}>
                    <span className="hot-img">
                      <img src={image(e)} alt="" />
                      <b>
                        {seatsLeft(e)}
                        {e.order ? e.order.unit : "자리"} 남음
                      </b>
                    </span>
                    <small className={e.order ? "is-order" : "is-meet"}>
                      {e.order ? ORDER : e.activity}
                    </small>
                    <strong>{e.title}</strong>
                    <span className="hot-meter" aria-hidden="true">
                      <i style={{ width: `${Math.round(fill(e) * 100)}%` }} />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {rest.length > 0 && (
            <div className="discover-block">
              <h2>모집 중</h2>
              <ul className="schedule-list">
                {rest.map((e) => {
                  const joined = joinedIds.includes(e.id),
                    o = e.order;
                  return (
                    <li key={e.id}>
                      <button type="button" onClick={() => onOpen(e)}>
                        <span className="schedule-text">
                          <small className={o ? "is-order" : "is-meet"}>
                            {o
                              ? `${ORDER} · ${orderTemplate(o.kind).label}`
                              : `모임 · ${e.activity}`}
                            {joined && <b>참여 중</b>}
                          </small>
                          <strong>{e.title}</strong>
                          <span className="schedule-meta">
                            <MapPin size={13} />
                            {e.meetingPoint}
                            <span aria-hidden="true">·</span>
                            {when(e)}
                          </span>
                          <span className="schedule-count">
                            <Users size={13} />
                            {o
                              ? `${o.quantity}/${o.maximum}${o.unit}`
                              : `${e.count}/${e.capacity}명`}
                          </span>
                        </span>
                        <img src={image(e)} alt="" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
