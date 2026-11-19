import { FriendAvatar } from "../characters/FriendAvatar";
import "./guided-sheet.css";
export function CharacterPrompt({ text }: { text: string }) {
  return (
    <div className="character-prompt">
      <FriendAvatar tone="grape" />
      <p>{text}</p>
    </div>
  );
}
export function SheetSteps({
  current,
  labels = ["내용 확인", "수량 선택", "신청 확인"],
}: {
  current: number;
  labels?: string[];
}) {
  return (
    <div
      className="sheet-steps"
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={labels.length}
      aria-valuenow={current + 1}
      aria-label={`${current + 1}단계: ${labels[current]}`}
    >
      <div aria-hidden="true">
        {labels.map((label, i) => (
          <span key={label} className={i <= current ? "is-done" : ""} />
        ))}
      </div>
      <span>
        {labels[current]}
        <small>
          {current + 1}/{labels.length}
        </small>
      </span>
    </div>
  );
}
