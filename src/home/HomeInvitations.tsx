import { useState } from "react";
import { MapPin } from "lucide-react";
import type { CommunityEvent } from "../api/community-types";
import { orderLabels, orderState } from "../orders/shared-orders";
import { dateText } from "../lib/time";
import MeetingCoverImage from "../meetings/MeetingCoverImage";
import { programRecruiting } from "../meetings/official-programs";
import { inTimeSlot, timeSlots, type TimeSlot } from "./home-feed";
import "./home-invitations.css";

export function InvitationCard({
  event: e,
  joined,
  onOpen,
}: {
  event: CommunityEvent;
  joined: boolean;
  onOpen: () => void;
}) {
  const order = e.order;
  const schedule = order?.scheduleTbd ? "날짜 조율 중" : `${dateText(e.date)} · ${e.start}`;
  const label = e.external
    ? `운영 ${e.external.publisher}`
    : order
      ? `함께 주문 · ${orderLabels[orderState(order)]}`
      : e.activity;
  const companions = e.companions?.count || 0;
  return (
    <article className={`home-invitation${e.external ? " is-external" : ""}`}>
      <button
        type="button"
        className="home-invitation-open"
        onClick={onOpen}
        aria-label={`${e.title} · ${schedule} · ${e.meetingPoint} · ${e.external ? "같이 갈 사람 보기" : "약속 상세 보기"}`}
      >
        <span className="home-invitation-media">
          <MeetingCoverImage event={e} />
          {joined && <span className="home-invitation-badge">참여 중</span>}
        </span>
        <span className="home-invitation-copy">
          <span className="home-invitation-tag">{label}</span>
          <strong className="home-invitation-title">{e.title}</strong>
          <span className="home-invitation-when">{schedule}</span>
          <span className="home-invitation-meta">
            <span className="home-invitation-place">
              <MapPin size={13} />
              {e.meetingPoint}
            </span>
            {!e.external && (
              <span>
                {order
                  ? `${order.quantity}/${order.maximum}${order.unit}`
                  : `${e.count}/${e.capacity}명`}
              </span>
            )}
          </span>
        </span>
      </button>
      {e.external && (
        <div className="home-invitation-actions">
          <button type="button" className="home-invitation-go" onClick={onOpen}>
            {e.companions?.me ? "같이 가는 중" : "같이 가요"}
            {companions > 0 && <b>{companions}명</b>}
          </button>
          {programRecruiting(e.external) && (
            <a href={e.external.applyUrl} target="_blank" rel="noopener noreferrer">
              {e.external.publisher}에 신청 ↗
            </a>
          )}
        </div>
      )}
    </article>
  );
}

export default function HomeInvitations({
  events,
  joinedIds,
  ready,
  error,
  onOpen,
  onBrowse,
  onPropose,
}: {
  events: CommunityEvent[];
  joinedIds: string[];
  ready: boolean;
  error: boolean;
  onOpen: (event: CommunityEvent) => void;
  onBrowse: () => void;
  onPropose: () => void;
}) {
  const [slot, setSlot] = useState<TimeSlot>("all");
  const shown = events.filter((e) => inTimeSlot(e, slot));
  const label = timeSlots.find((s) => s.id === slot)!.label;
  return (
    <section
      className="home-invitations"
      id="home-invitations"
      aria-labelledby="home-invitations-title"
    >
      <div className="home-section-heading">
        <h2 id="home-invitations-title">같이 갈 사람을 찾아요</h2>
        {ready && (
          <button type="button" className="text-link home-browse" onClick={onBrowse}>
            전체·검색 ↗
          </button>
        )}
      </div>
      <div className="home-slot-chips" role="group" aria-label="시간대">
        {timeSlots.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={slot === s.id}
            onClick={() => setSlot(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>
      {!ready ? (
        <p className="home-feed-state" role="status">
          {error ? "모임 연결을 다시 확인해 주세요." : "함께할 약속을 불러오고 있어요…"}
        </p>
      ) : !shown.length ? (
        <div className="home-feed-empty">
          <p>
            {slot === "all" ? "아직 같이 갈 약속이 없어요." : `${label}에 열린 약속이 아직 없어요.`}
          </p>
          <div>
            {slot !== "all" && (
              <button type="button" className="text-link" onClick={() => setSlot("all")}>
                전체 보기
              </button>
            )}
            <button type="button" className="text-link" onClick={onPropose}>
              {slot === "all" ? "포동이랑 약속 열기 ＋" : `${label} 약속 열기 ＋`}
            </button>
          </div>
        </div>
      ) : (
        <div className="home-invitation-grid">
          {shown.slice(0, 3).map((e) => (
            <InvitationCard
              key={e.id}
              event={e}
              joined={joinedIds.includes(e.id)}
              onOpen={() => onOpen(e)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
