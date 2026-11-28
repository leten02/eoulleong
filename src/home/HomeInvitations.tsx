import { MapPin } from "lucide-react";
import type { CommunityEvent } from "../api/community-types";
import { orderLabels, orderState } from "../orders/shared-orders";
import { dateText } from "../lib/time";
import MeetingCoverImage from "../meetings/MeetingCoverImage";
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
    ? `${e.external.publisher}${e.external.registrationEnd ? ` · ${e.external.registrationEnd.slice(5).replace("-", ".")}까지` : ""}`
    : order
      ? `함께 주문 · ${orderLabels[orderState(order)]}`
      : e.activity;
  return (
    <article className="home-invitation">
      <button
        type="button"
        className="home-invitation-open"
        onClick={onOpen}
        aria-label={`${e.title} · ${schedule} · ${e.meetingPoint} · ${e.external ? "공식 모집 안내 보기" : "약속 상세 보기"}`}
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
            <span>
              {e.external
                ? "공식 신청"
                : order
                  ? `${order.quantity}/${order.maximum}${order.unit}`
                  : `${e.count}/${e.capacity}명`}
            </span>
          </span>
        </span>
      </button>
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
  onMap,
  onPropose,
}: {
  events: CommunityEvent[];
  joinedIds: string[];
  ready: boolean;
  error: boolean;
  onOpen: (event: CommunityEvent) => void;
  onBrowse: () => void;
  onMap: () => void;
  onPropose: () => void;
}) {
  return (
    <section
      className="home-invitations"
      id="home-invitations"
      aria-labelledby="home-invitations-title"
    >
      <div className="home-section-heading">
        <h2 id="home-invitations-title">지금 모집 중</h2>
        <button type="button" className="text-link" disabled={!ready} onClick={onBrowse}>
          전체 보기 ↗
        </button>
      </div>
      {!ready ? (
        <p className="home-feed-state" role="status">
          {error ? "모임 연결을 다시 확인해 주세요." : "함께할 약속을 불러오고 있어요…"}
        </p>
      ) : !events.length ? (
        <div className="home-feed-empty">
          <p>아직 모집 중인 약속이 없어요.</p>
          <button type="button" className="text-link" onClick={onPropose}>
            포동이랑 첫 모임 열기 ＋
          </button>
        </div>
      ) : (
        <div className="home-invitation-grid">
          {events.slice(0, 3).map((e, i) => (
            <div key={e.id} className={i === 2 ? "home-third-invitation" : undefined}>
              <InvitationCard
                event={e}
                joined={joinedIds.includes(e.id)}
                onOpen={() => onOpen(e)}
              />
            </div>
          ))}
        </div>
      )}
      <button type="button" className="home-map-link text-link" onClick={onMap}>
        <MapPin size={15} />
        지도에서 모임 보기 ↗
      </button>
    </section>
  );
}
