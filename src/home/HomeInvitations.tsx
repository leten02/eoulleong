import { MapPin } from "lucide-react";
import type { CommunityEvent } from "../api/community-types";
import { orderLabels, orderState } from "../orders/shared-orders";
import { dateText } from "../lib/time";
import MeetingCoverImage from "../meetings/MeetingCoverImage";
import { programRecruiting } from "../meetings/official-programs";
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
