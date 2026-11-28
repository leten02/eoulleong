import { CalendarCheck, ChevronRight } from "lucide-react";
import { FriendAvatar } from "../characters/FriendAvatar";
import type { AvatarTone } from "../characters/characters";
import type { CharacterAccessory } from "../characters/persona";
import type { PublicPlace } from "../map/places";
import { gatheringImage } from "./planning";
import type { CommunityEvent } from "../api/community-types";
import { dateText } from "../lib/time";

// Who is coming: host first, up to six faces, the rest as "+N".
export function MeetingFaces({ event }: { event: CommunityEvent }) {
  const faces = event.faces || [];
  if (!faces.length) return null;
  return (
    <section className="detail-faces" aria-label="참여 중인 이웃">
      <h3>
        참여 중인 이웃 <b>{event.count}</b>/{event.capacity}
      </h3>
      <ul>
        {faces.map((f, i) => (
          <li key={i}>
            <FriendAvatar
              tone={f.avatar as AvatarTone}
              accessory={f.accessory as CharacterAccessory}
              look={f.look}
            />
            <span>{f.name}</span>
            {f.isHost && <em>주최</em>}
          </li>
        ))}
        {event.count > faces.length && (
          <li className="is-more">
            <span className="detail-more">+{event.count - faces.length}</span>
          </li>
        )}
      </ul>
    </section>
  );
}

// The meeting place on Kakao Map: its own page has booking, phone and opening hours when the place offers them.
export function PlaceActions({ place }: { place?: PublicPlace | null }) {
  const placePage =
    place && /^\d+$/.test(place.id) ? `https://place.map.kakao.com/${place.id}` : null;
  if (!placePage) return null;
  return (
    <a className="place-book" href={placePage} target="_blank" rel="noopener noreferrer">
      <CalendarCheck size={18} />
      <span>
        <strong>장소 정보·예약</strong>
        <small>카카오맵에서 예약·전화·영업시간 확인</small>
      </span>
      <ChevronRight size={18} />
    </a>
  );
}

// Keep going after a detail: two meetings like this one, or open your own.
export function SimilarMeetings({
  event,
  events,
  onOpen,
  onCreate,
}: {
  event: CommunityEvent;
  events: CommunityEvent[];
  onOpen: (e: CommunityEvent) => void;
  onCreate: () => void;
}) {
  const now = Date.now();
  const others = events.filter(
    (e) =>
      e.id !== event.id &&
      !e.order &&
      e.status !== "cancelled" &&
      Date.parse(e.endsAt) > now &&
      e.count < e.capacity,
  );
  const picks = [
    ...others.filter((e) => e.activity === event.activity),
    ...others.filter((e) => e.activity !== event.activity && e.date === event.date),
  ].slice(0, 2);
  return (
    <section className="detail-similar" aria-label="이런 모임도 있어요">
      {picks.length > 0 && (
        <>
          <h3>이런 모임도 있어요</h3>
          <ul>
            {picks.map((e) => (
              <li key={e.id}>
                <button type="button" onClick={() => onOpen(e)}>
                  <img src={gatheringImage(e)} alt="" />
                  <span>
                    <strong>{e.title}</strong>
                    <small>
                      {dateText(e.date)} {e.start} · {e.count}/{e.capacity}명
                    </small>
                  </span>
                  <ChevronRight size={18} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="detail-own">
        <span>딱 맞는 모임이 없나요?</span>
        <button type="button" className="text-link" onClick={onCreate}>
          내가 열기
          <ChevronRight size={16} />
        </button>
      </div>
    </section>
  );
}
