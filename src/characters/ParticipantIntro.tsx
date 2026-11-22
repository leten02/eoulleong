import { Check } from "lucide-react";
import type { AvatarTone } from "./characters";
import { FriendAvatar } from "./FriendAvatar";
import type { CharacterAccessory } from "./persona";

import { characters, accessoryOptions } from "./characters";
import { useMyLook } from "../app/useAppState";
export default function ParticipantIntro({
  nickname,
  tone,
  accessory = "wave",
  onAccessory,
  onNickname,
  onTone,
  nameLabel = "별명",
}: {
  nickname: string;
  tone: AvatarTone;
  accessory?: CharacterAccessory;
  onAccessory: (accessory: CharacterAccessory) => void;
  nameLabel?: string;
  onNickname: (name: string) => void;
  onTone: (tone: AvatarTone) => void;
}) {
  const look = useMyLook();
  return (
    <section className="participant-intro" aria-label="내 캐릭터와 별명">
      <div className="participant-stage">
        <FriendAvatar
          key={`${tone}-${accessory}`}
          tone={tone}
          accessory={accessory}
          look={look}
          className="character-arrive"
        />
        <strong aria-live="polite">{nickname.trim() || "오늘의 나"}</strong>
      </div>
      <fieldset className="participant-characters">
        <legend>오늘의 포동이</legend>
        <div>
          {characters.map((c) => (
            <button
              type="button"
              key={c.tone}
              aria-label={c.label}
              aria-pressed={tone === c.tone}
              onClick={() => onTone(c.tone)}
            >
              <FriendAvatar tone={c.tone} look={look} />
              {tone === c.tone && (
                <i>
                  <Check size={12} />
                </i>
              )}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="character-accessories">
        <legend>오늘은 이 모습으로</legend>
        <div>
          {accessoryOptions.map((option) => (
            <button
              type="button"
              key={option.id}
              aria-pressed={accessory === option.id}
              aria-label={option.label}
              onClick={() => onAccessory(option.id)}
            >
              <FriendAvatar tone={tone} accessory={option.id} look={look} />
              <span>{option.label}</span>
              {accessory === option.id && (
                <i>
                  <Check size={12} />
                </i>
              )}
            </button>
          ))}
        </div>
      </fieldset>
      <label>
        {nameLabel}
        <input
          name="nickname"
          required
          maxLength={12}
          autoComplete="nickname"
          placeholder={nameLabel.includes("이름") ? "예: 김하늘" : "예: 느긋한친구"}
          value={nickname}
          onChange={(e) => onNickname(e.target.value)}
        />
      </label>
    </section>
  );
}
