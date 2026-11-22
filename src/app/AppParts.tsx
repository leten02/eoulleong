// Small pieces shared by the app shell and pages.
import { useState } from "react";
import { ArrowRight, Users, MapPin, MessageCircle, Check } from "lucide-react";
import MascotMotion, { type MascotAction } from "../characters/MascotMotion";
import BrandWordmark from "./BrandWordmark";
import { FeelingCharacter, feelingLabels } from "../meetings/MeetingReflection";
import PersonaPicker from "../characters/ParticipationPersona";
import { gatheringImage } from "../meetings/planning";
import type {
  CommunityEvent,
  CommunityRoom,
  ReviewRequest,
  ParticipationRecord,
} from "../api/community-types";
import type { ParticipationPersona } from "../characters/persona";
import { dateText } from "../lib/time";
export function Brand() {
  return (
    <>
      <span className="logo-mark" aria-hidden="true">
        <img src="/brand-mark.svg" alt="" />
      </span>
      <BrandWordmark />
    </>
  );
}
export function EventCard({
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
export function Empty({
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
export function EditPersona({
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
export function ReviewCard({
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
