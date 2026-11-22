import { useState } from "react";
import { characterImage } from "../characters/characters";
import type { AvatarTone } from "../characters/characters";
import type { CommunityEvent, MeetingFeeling, ParticipationRecord } from "../api/community-types";
import "./meeting-reflection.css";
export const feelingLabels = { happy: "좋았어요", sad: "아쉬웠어요" };
export function FeelingCharacter({
  avatar,
  feeling,
}: {
  avatar: AvatarTone;
  feeling: MeetingFeeling;
}) {
  return (
    <span className={`feeling-character feeling-${avatar}`} aria-hidden="true">
      <img
        src={
          feeling === "happy" ? characterImage(avatar) : `/characters/feelings/${avatar}-sad.png`
        }
        alt=""
      />
    </span>
  );
}
export default function MeetingReflection({
  event,
  record,
  busy,
  onSave,
}: {
  event: CommunityEvent;
  record: ParticipationRecord;
  busy: boolean;
  onSave: (feeling: MeetingFeeling | null) => Promise<void>;
}) {
  const [feeling, setFeeling] = useState<MeetingFeeling | null>(record.feeling);
  return (
    <form
      className="meeting-reflection"
      onSubmit={(e) => {
        e.preventDefault();
        if (feeling) void onSave(feeling);
      }}
    >
      <p className="reflection-event">{event.title}</p>
      <p>나만 보는 기록</p>
      <div className="reflection-options">
        {(["happy", "sad"] as const).map((value) => (
          <button
            key={value}
            type="button"
            disabled={busy}
            aria-pressed={feeling === value}
            onClick={() => setFeeling(value)}
          >
            <FeelingCharacter avatar={record.avatar} feeling={value} />
            <span>{feelingLabels[value]}</span>
          </button>
        ))}
      </div>
      <button type="submit" className="btn primary full" disabled={busy || !feeling}>
        {busy ? "저장 중…" : "느낌 저장하기"}
      </button>
      {record.feeling && (
        <button
          type="button"
          disabled={busy}
          className="text-link reflection-clear"
          onClick={() => void onSave(null)}
        >
          기록 지우기
        </button>
      )}
    </form>
  );
}
