import { useEffect, useRef, useState } from "react";
import { communityApi } from "../api/community-api";
import { FriendAvatar } from "../characters/FriendAvatar";
import "./name-gate.css";

/**
 * Shown once, right after the first Kakao login (and to existing accounts on their next visit):
 * the name 어울렁 fills in when joining a meeting. It cannot be skipped; each meeting can still use
 * a nickname instead. With `onClose` it is the 내 어울렁 "이름 바꾸기" sheet, which can be closed.
 */
export default function NameGate({
  onSaved,
  initial = "",
  onClose,
}: {
  onSaved: (displayName: string) => void;
  initial?: string;
  onClose?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const editing = Boolean(onClose);
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    const stay = (e: Event) => {
      e.preventDefault();
      onClose?.();
    };
    el?.addEventListener("cancel", stay);
    return () => {
      el?.removeEventListener("cancel", stay);
      el?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const trimmed = name.trim();
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!trimmed || busy) return;
    if (trimmed === initial) return onClose?.();
    setBusy(true);
    setError("");
    try {
      const saved = await communityApi<{ displayName: string }>("profile.name", { name: trimmed });
      onSaved(saved.displayName);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "이름을 저장하지 못했어요. 다시 시도해 주세요.",
      );
      setBusy(false);
    }
  }
  return (
    <dialog ref={ref} className="name-gate" aria-labelledby="name-gate-title">
      <form onSubmit={save}>
        <div className="name-gate-hello">
          <FriendAvatar tone="grape" accessory="wave" />
          <p>{editing ? "새 이름을 알려 주세요." : "반가워요! 어울렁에서 뭐라고 부르면 될까요?"}</p>
        </div>
        <h2 id="name-gate-title">{editing ? "이름 바꾸기" : "어울렁에서 쓸 이름"}</h2>
        <label className="name-gate-field">
          <span className="sr-only">이름</span>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={12}
            placeholder="예: 김민지, 민지"
            autoComplete="name"
          />
        </label>
        <p className="name-gate-note">
          모임에 참여할 때 기본으로 채워져요. 모임마다 별명으로 바꿀 수 있고, 직장은 묻지 않아요.
        </p>
        {error && (
          <p className="name-gate-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn primary full" disabled={!trimmed || busy}>
          {busy ? "저장하고 있어요…" : editing ? "저장" : "시작하기"}
        </button>
        {editing && (
          <button type="button" className="btn outlined full" onClick={onClose} disabled={busy}>
            취소
          </button>
        )}
      </form>
    </dialog>
  );
}
