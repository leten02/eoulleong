import { MapPin, Users, ArrowUpRight } from "lucide-react";
import type { CommunityEvent } from "../api/community-types";
import { gatheringImage } from "../meetings/planning";
import { orderTemplate, orderLabels, orderState } from "../orders/shared-orders";
import { FriendAvatar } from "../characters/FriendAvatar";
import type { AvatarTone } from "../characters/characters";
import { dateText } from "../lib/time";
import OfficialProgramPoster from "../meetings/OfficialProgramPoster";
import { programQuota } from "../meetings/official-programs";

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
  return (
    <article className="home-invitation rounded-card">
      <button type="button" className="home-invitation-open" onClick={onOpen}>
        <span className="home-invitation-tag">
          {e.external
            ? `${e.external.publisher} · 공식 모집`
            : order
              ? `함께 주문 · ${orderLabels[orderState(order)]}`
              : e.activity}
          {joined && " · 참여 중"}
        </span>
        {e.external?.registrationEnd && (
          <span className="home-official-deadline">
            {e.external.registrationEnd.slice(5).replace("-", ".")}까지 모집 · 대상 확인
          </span>
        )}
        <span className="home-invitation-body">
          <span>
            <strong>{e.title}</strong>
            {e.description && <span className="home-invitation-intro">{e.description}</span>}
            {e.cost && <span className="home-invitation-cost">{e.cost}</span>}
          </span>
          {e.external ? (
            <OfficialProgramPoster program={e.external} preview />
          ) : (
            <img
              src={order ? orderTemplate(order.kind).image : gatheringImage(e)}
              alt=""
              loading="lazy"
            />
          )}
        </span>
        <span className="home-invitation-when">
          {order?.scheduleTbd ? "날짜 조율 중" : `${dateText(e.date)} · ${e.start}–${e.end}`}
        </span>
        <span className="home-invitation-place">
          <MapPin size={13} />
          {e.meetingPoint}
        </span>
        <span className="home-invitation-people">
          <span className="home-face-stack">
            {(e.faces || []).slice(0, 2).map((f, i) => (
              <FriendAvatar key={i} tone={f.avatar as AvatarTone} look={f.look} />
            ))}
          </span>
          <span>
            {e.external ? (
              programQuota(e.capacity)
            ) : order ? (
              `${order.quantity}/${order.maximum}${order.unit} 모였어요`
            ) : (
              <>
                <Users size={14} /> {e.count}/{e.capacity}명
              </>
            )}
            <small>
              {e.external
                ? "공식 신청·선정 별도"
                : `${e.faces?.find((f) => f.isHost)?.name || e.hostAlias} 제안`}
            </small>
          </span>
          <ArrowUpRight size={17} />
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
        <div>
          <p className="home-kicker">처음 와도, 혼자 와도 괜찮아요</p>
          <h2 id="home-invitations-title">함께할 약속, 어울렁</h2>
        </div>
        <button type="button" className="text-link" disabled={!ready} onClick={onBrowse}>
          약속 더 보기 ↗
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
