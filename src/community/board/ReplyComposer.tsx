import { useEffect, useState, type FormEvent } from "react";
import { FriendAvatar } from "../../characters/FriendAvatar";
import { communityApi } from "../../api/community-api";
import type { BoardAuthor, CommunityUser } from "../../api/community-types";
import { errorText } from "./shared";
export default function ReplyComposer({
  postId,
  user,
  author,
  onLogin,
  onSaved,
}: {
  postId: string;
  user: CommunityUser | null;
  author: BoardAuthor | null;
  onLogin: () => void;
  onSaved: () => void;
}) {
  const key = `eoulleong-board-reply:${user?.id || "guest"}:${postId}`;
  const [draft, setDraft] = useState(() => {
    try {
      const guestKey = `eoulleong-board-reply:guest:${postId}`;
      const own = JSON.parse(sessionStorage.getItem(key) || "null"),
        guest = JSON.parse(sessionStorage.getItem(guestKey) || "null");
      const d =
        user &&
        typeof guest?.body === "string" &&
        guest.body.trim() &&
        guest.expiresAt > Date.now() &&
        (!own || guest.expiresAt > own.expiresAt)
          ? guest
          : own || guest;
      if (
        d?.expiresAt > Date.now() &&
        d.expiresAt < Date.now() + 1800001 &&
        typeof d.body === "string"
      ) {
        if (user) sessionStorage.removeItem(guestKey);
        return {
          body: d.body,
          name: d.name || author?.name || "",
          clientId: d.clientId || crypto.randomUUID(),
        };
      }
    } catch {}
    return {
      body: "",
      name: author?.name || "",
      clientId: crypto.randomUUID(),
    };
  });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({ ...draft, expiresAt: Date.now() + 1800000 }),
      );
    } catch {}
  }, [key, draft]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!user) {
      onLogin();
      return;
    }
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await communityApi("board.comment.create", {
        postId,
        body: draft.body,
        clientId: draft.clientId,
        persona: {
          name: draft.name,
          avatar: author?.avatar || "grape",
          accessory: "wave",
          nameMode: "nickname",
          mood: "",
        },
      });
      setDraft({ ...draft, body: "", clientId: crypto.randomUUID() });
      onSaved();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="board-reply-composer" onSubmit={submit}>
      <FriendAvatar tone={author?.avatar || "grape"} />
      <div>
        {user && (
          <label>
            표시할 별명
            <input
              required
              maxLength={12}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </label>
        )}
        <label className="sr-only" htmlFor="board-reply">
          답글 내용
        </label>
        <textarea
          id="board-reply"
          maxLength={500}
          rows={3}
          placeholder="편하게 답글을 남겨 주세요."
          value={draft.body}
          onChange={(e) => setDraft({ ...draft, body: e.target.value })}
        />
        <div className="board-reply-footer">
          <span>{draft.body.length}/500</span>
          {user ? (
            <button
              className="btn primary"
              disabled={busy || !draft.body.trim() || !draft.name.trim()}
            >
              {busy ? "저장 중…" : "답글 올리기"}
            </button>
          ) : (
            <button type="button" className="btn primary" onClick={onLogin}>
              로그인하고 답글 쓰기
            </button>
          )}
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
