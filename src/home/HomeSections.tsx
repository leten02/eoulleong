import type { BoardPost, CommunityEvent } from "../api/community-types";
import MeetingCoverImage from "../meetings/MeetingCoverImage";
import { programDeadline } from "../meetings/official-programs";
import { daysUntil, weekdayShort } from "../lib/time";
import { noticePrefix } from "./home-feed";
import "./home-sections.css";

/** "오늘", "내일", "목" within the week; "12.7 월" further out. */
export function whenShort(date: string, now = Date.now()) {
  const days = daysUntil(date, now);
  if (days === 0) return "오늘";
  if (days === 1) return "내일";
  if (days > 1 && days < 7) return weekdayShort(date);
  const [, m, d] = date.split("-").map(Number);
  return `${m}.${d} ${weekdayShort(date)}`;
}
const span = (e: CommunityEvent) => (e.end ? `${e.start}-${e.end}` : e.start);

/** One line under the hero, only while an operator notice is live. */
export function HomeNotice({ post, onOpen }: { post: BoardPost; onOpen: () => void }) {
  return (
    <button type="button" className="home-line home-notice" onClick={onOpen}>
      <b>중요 안내</b>
      <span>{post.title.replace(noticePrefix, "").trim()}</span>
      <i aria-hidden="true">↗</i>
    </button>
  );
}
/** My next meeting as a single line; the room is one tap away. */
export function HomeNextLine({ event, onOpen }: { event: CommunityEvent; onOpen: () => void }) {
  return (
    <button type="button" className="home-line home-next-line" onClick={onOpen}>
      <b>내 다음 약속</b>
      <span>
        {whenShort(event.date)} {event.start} · {event.title}
      </span>
      <em>{event.unread ? `새 이야기 ${event.unread}` : "인사방"} →</em>
    </button>
  );
}

export function HomeNextCard({ event, onOpen }: { event: CommunityEvent; onOpen: () => void }) {
  return (
    <button type="button" className="home-next-card" onClick={onOpen}>
      <span className="home-next-eyebrow">내 다음 약속</span>
      <span className="home-next-date">
        <b>{event.date.slice(8)}</b>
        <span>
          {Number(event.date.slice(5, 7))}월 {weekdayShort(event.date)}요일
          <strong>{event.start}</strong>
        </span>
      </span>
      <strong className="home-next-title">{event.title}</strong>
      <span className="home-next-enter">
        {event.unread ? `새 이야기 ${event.unread}` : "인사방 열기"} →
      </span>
    </button>
  );
}

function MeetingCard({
  event: e,
  joined,
  onOpen,
}: {
  event: CommunityEvent;
  joined: boolean;
  onOpen: () => void;
}) {
  const note = e.description.split("\n")[0].trim();
  return (
    <button type="button" className="home-meeting" onClick={onOpen}>
      <span className="home-meeting-media">
        <MeetingCoverImage event={e} />
        <span className="home-meeting-chip">{joined ? "참여 중" : e.activity}</span>
      </span>
      <strong>{e.title}</strong>
      <span className="home-meeting-when">
        {whenShort(e.date)} {span(e)} · {e.meetingPoint}
      </span>
      <span className="home-meeting-note">
        {e.count}/{e.capacity}명{note && ` · ${note}`}
      </span>
    </button>
  );
}

/** The heart of the app: meetings people opened, newest dates first. */
export function HomeMeetings({
  events,
  joinedIds,
  ready,
  error,
  onOpen,
  onBrowse,
}: {
  events: CommunityEvent[];
  joinedIds: string[];
  ready: boolean;
  error: boolean;
  onOpen: (event: CommunityEvent) => void;
  onBrowse: () => void;
}) {
  return (
    <section className="home-block" aria-labelledby="home-meetings-title">
      <div className="home-block-heading">
        <h2 id="home-meetings-title">같이할 사람을 모집해요</h2>
        {ready && (
          <button type="button" className="text-link home-browse" onClick={onBrowse}>
            모집 중인 모임 보기 ↗
          </button>
        )}
      </div>
      {!ready ? (
        <p className="home-feed-state" role="status">
          {error ? "모임 연결을 다시 확인해 주세요." : "함께할 약속을 불러오고 있어요…"}
        </p>
      ) : events.length ? (
        <div className="home-meeting-grid">
          {events.slice(0, 3).map((e) => (
            <MeetingCard
              key={e.id}
              event={e}
              joined={joinedIds.includes(e.id)}
              onOpen={() => onOpen(e)}
            />
          ))}
        </div>
      ) : (
        <p className="home-feed-state">
          아직 모집 중인 모임이 없어요. 아래 클래스·행사도 둘러보세요.
        </p>
      )}
    </section>
  );
}

/** Official classes and events in Okcheon, each one opening its 같이 가요 sheet. */
export function HomeOpenings({
  programs,
  onOpen,
  onMore,
}: {
  programs: CommunityEvent[];
  onOpen: (event: CommunityEvent) => void;
  onMore: () => void;
}) {
  if (!programs.length) return null;
  return (
    <section className="home-block" aria-labelledby="home-openings-title">
      <div className="home-block-heading">
        <h2 id="home-openings-title">옥천에서 열리는 클래스·행사</h2>
        <button type="button" className="text-link" onClick={onMore}>
          전체 일정 보기 ↗
        </button>
      </div>
      <div className="home-opening-list">
        {programs.slice(0, 2).map((e) => {
          const deadline = programDeadline(e.external!);
          const going = e.companions?.count || 0;
          return (
            <button key={e.id} type="button" className="home-opening" onClick={() => onOpen(e)}>
              <span className="home-opening-poster">
                <MeetingCoverImage event={e} />
              </span>
              <span className="home-opening-copy">
                <small>{e.external!.publisher} · 공식 모집</small>
                <strong>{e.title}</strong>
                <span>
                  {whenShort(e.date)} · {span(e)}
                </span>
                <span className="home-opening-note">
                  {deadline && deadline !== "마감" ? `신청 ${deadline}` : "공식 안내 확인"}
                  {going > 0 && ` · 같이 가요 ${going}명`}
                </span>
                <em>프로그램 안내 보기 →</em>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
