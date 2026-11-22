import { useState } from "react";
import PersonaPicker from "./ParticipationPersona";
import { FriendAvatar } from "./FriendAvatar";
import type { ParticipationPersona } from "./persona";

// Uses the saved character and nickname as-is; the full picker opens only when the person asks.
export default function SavedIdentity({
  value,
  onChange,
  previous,
  nameLabel,
}: {
  value: ParticipationPersona;
  onChange: (persona: ParticipationPersona) => void;
  previous?: ParticipationPersona;
  nameLabel: string;
}) {
  const [editing, setEditing] = useState(false);
  const [hasSavedName] = useState(() => Boolean(value.name.trim()));
  if (editing) return <PersonaPicker value={value} onChange={onChange} previous={previous} />;
  return (
    <>
      <div className="live-join-identity">
        <FriendAvatar tone={value.avatar} accessory={value.accessory} />
        {hasSavedName ? (
          <strong>{value.name}</strong>
        ) : (
          <label>
            {nameLabel}
            <input
              required
              maxLength={12}
              placeholder="예: 느긋한친구"
              value={value.name}
              onChange={(e) => onChange({ ...value, name: e.target.value })}
            />
          </label>
        )}
      </div>
      <button type="button" className="text-link" onClick={() => setEditing(true)}>
        캐릭터와 이름 수정
      </button>
    </>
  );
}
