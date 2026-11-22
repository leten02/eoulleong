import ParticipantIntro from "./ParticipantIntro";
import { moods, normalizePersona, type ParticipationPersona } from "./persona";
export default function PersonaPicker({
  value,
  onChange,
  previous,
}: {
  value: ParticipationPersona;
  onChange: (persona: ParticipationPersona) => void;
  previous?: ParticipationPersona;
}) {
  return (
    <section className="persona-picker">
      <div className="persona-heading">
        <h3>오늘은 어떤 나로 만날까요?</h3>
        {previous && (
          <button
            type="button"
            className="text-link"
            onClick={() => onChange({ ...normalizePersona(previous) })}
          >
            지난 설정 쓰기
          </button>
        )}
      </div>
      <div className="mode-switch persona-mode">
        {(["nickname", "name"] as const).map((mode) => (
          <button
            type="button"
            key={mode}
            aria-pressed={value.nameMode === mode}
            className={value.nameMode === mode ? "active" : ""}
            onClick={() => onChange({ ...value, nameMode: mode })}
          >
            {mode === "nickname" ? "별명으로" : "본명으로"}
          </button>
        ))}
      </div>
      <ParticipantIntro
        nickname={value.name}
        tone={value.avatar}
        accessory={value.accessory}
        onAccessory={(accessory) => onChange({ ...value, accessory })}
        nameLabel={value.nameMode === "name" ? "이번 모임에서 쓸 이름" : "이번 별명"}
        onNickname={(name) => onChange({ ...value, name })}
        onTone={(avatar) => onChange({ ...value, avatar })}
      />
      <fieldset className="persona-moods">
        <legend>
          오늘 나는… <span className="optional">선택</span>
        </legend>
        {moods.map((mood) => (
          <button
            type="button"
            key={mood}
            aria-pressed={value.mood === mood}
            onClick={() => onChange({ ...value, mood: value.mood === mood ? "" : mood })}
          >
            {mood}
          </button>
        ))}
      </fieldset>
    </section>
  );
}
