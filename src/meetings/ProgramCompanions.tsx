import { useState, type FormEvent } from "react";
import type { CommunityEvent, ProgramCompanions as Companions } from "../api/community-types";
import { FriendAvatar } from "../characters/FriendAvatar";
import type { CharacterAccessory } from "../characters/persona";
import { useApp } from "../app/useAppState";
import "./program-companions.css";

// "같이 가요" is only a wish to go together. Applying and selection stay with the organizer.
export default function ProgramCompanions({ event }: { event: CommunityEvent }) {
  const { me, perform, busy, error, loginFor, go } = useApp();
  const [state, setState] = useState<Companions>(
    event.companions || { count: 0, me: null, people: [], threadId: null },
  );
  const [name, setName] = useState(
    state.me?.name || me?.lastPersona?.name || me?.displayName || "",
  );
  const [note, setNote] = useState(state.me?.note || "");
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const ended = Date.parse(event.endsAt) <= Date.now();
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!me) return loginFor(event.id);
    const next = await perform<Companions>("program.go", {
      programId: event.id,
      persona: {
        name: name.trim(),
        avatar: me.lastPersona?.avatar || "grape",
        accessory: me.lastPersona?.accessory || "wave",
      },
      note: note.trim(),
    });
    if (next) {
      setState(next);
      setEditing(false);
      setAsking(false);
    }
  }
  async function leave() {
    const next = await perform<Companions>("program.leave", { programId: event.id });
    if (next) {
      setState(next);
      setAsking(false);
    }
  }
  const form = !ended && (editing || (!state.me && asking));
  return (
    <section className="program-companions" aria-labelledby="program-companions-title">
      <div className="program-companions-head">
        <h4 id="program-companions-title">같이 갈 사람</h4>
        {state.count > 0 && <span>{state.count}명</span>}
      </div>
      {state.people.length > 0 ? (
        <ul className="program-companions-people">
          {state.people.map((p, i) => (
            <li key={p.name + i}>
              <FriendAvatar tone={p.avatar} accessory={p.accessory as CharacterAccessory} />
              <span>
                <strong>{p.name}</strong>
                {p.note && <small>{p.note}</small>}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="program-companions-empty">혼자 가기 어색하면 같이 갈 사람을 찾아요.</p>
      )}
      {!ended && !state.me && !asking && (
        <button
          type="button"
          className="btn outlined program-companions-open"
          onClick={() => setAsking(true)}
        >
          나도 같이 가요
        </button>
      )}
      {state.me && !editing && (
        <div className="program-companions-mine">
          <p>
            <strong>{state.me.name}</strong>(으)로 같이 가요를 남겼어요.
          </p>
          <div>
            {state.threadId && (
              <button
                type="button"
                className="btn primary"
                onClick={() => go("community", state.threadId!)}
              >
                같이 가는 사람들과 인사하기
              </button>
            )}
            {!ended && (
              <button type="button" className="text-link" onClick={() => setEditing(true)}>
                한마디 고치기
              </button>
            )}
            <button type="button" className="text-link" disabled={busy} onClick={leave}>
              취소
            </button>
          </div>
        </div>
      )}
      {form && (
        <form className="program-companions-form" onSubmit={submit}>
          <label>
            <span>이번에 쓸 별명</span>
            <input
              required
              maxLength={12}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 퇴근한 새봄"
            />
          </label>
          <label>
            <span>한마디 (선택)</span>
            <input
              maxLength={60}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="예: 혼자 가기 어색해서요, 같이 들어가요"
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn primary" disabled={busy || (!!me && !name.trim())}>
            {me ? (state.me ? "고친 내용 저장" : "같이 가요 남기기") : "로그인하고 같이 가요"}
          </button>
          <button
            type="button"
            className="text-link"
            onClick={() => {
              setAsking(false);
              setEditing(false);
            }}
          >
            닫기
          </button>
          <small className="program-companions-note">
            신청은 공식 폼에서 각자 해요. 직장은 보이지 않아요.
          </small>
        </form>
      )}
    </section>
  );
}
