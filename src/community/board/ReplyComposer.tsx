import { useEffect, useState, type FormEvent } from "react";
import { ArrowUp } from "lucide-react";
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
    [error, setError] = useState(""),
    [editingName, setEditingName] = useState(false);
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify({ ...draft, expiresAt: Date.now() + 1800000 }));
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
  const canSend = !busy && !!draft.body.trim() && (!user || !!draft.name.trim());
  return (
    // Same look as the chat input: one soft rounded field and a round send button.
    <form
      className="reply-composer mt-2 flex flex-col gap-2 border-t border-line pt-4"
      onSubmit={submit}
    >
      {user &&
        (editingName || !draft.name.trim() ? (
          <label className="flex items-center gap-2 text-[13px] text-[#6b6f78]">
            답글 별명
            <input
              required
              maxLength={12}
              autoFocus={editingName}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              onBlur={() => draft.name.trim() && setEditingName(false)}
              className="h-9 w-36 rounded-full border-0 bg-[#f3f1f7] px-3 text-sm text-ink focus:outline-2 focus:outline-[#d6c2e2]"
            />
          </label>
        ) : (
          <p className="m-0 flex items-center gap-1.5 text-[13px] text-[#6b6f78]">
            <span className="inline-block size-6 [&_img]:size-6 [&_svg]:size-6">
              <FriendAvatar tone={author?.avatar || "grape"} look={author?.look} />
            </span>
            <strong className="text-ink">{draft.name}</strong> 이름으로 남겨요
            <button
              type="button"
              className="text-link ml-1 text-[13px]"
              onClick={() => setEditingName(true)}
            >
              바꾸기
            </button>
          </p>
        ))}
      <label className="sr-only" htmlFor="board-reply">
        답글 내용
      </label>
      <div className="flex items-end gap-2">
        <textarea
          id="board-reply"
          maxLength={500}
          rows={1}
          placeholder={user ? "편하게 답글을 남겨 주세요." : "로그인하고 답글을 남겨 주세요."}
          value={draft.body}
          // Open login on a real tap or keypress; closing the login sheet refocuses this box.
          onClick={() => !user && onLogin()}
          onKeyDown={(e) => {
            if (!user) {
              e.preventDefault();
              onLogin();
            }
          }}
          onChange={(e) => {
            setDraft({ ...draft, body: e.target.value });
            e.target.style.height = "auto";
            e.target.style.height = Math.min(e.target.scrollHeight, 160) + "px";
          }}
          className="max-h-40 min-h-11 flex-1 resize-none rounded-[22px] border-0 bg-[#f3f1f7] px-4 py-[11px] font-[inherit] text-[15px] leading-[1.45] text-ink focus:outline-2 focus:outline-[#d6c2e2]"
        />
        <button
          type="submit"
          aria-label={busy ? "답글 올리는 중" : "답글 올리기"}
          disabled={!canSend}
          className="grid size-11 flex-none place-items-center rounded-full border-0 bg-primary text-white disabled:bg-[#d9d4dc]"
        >
          <ArrowUp size={20} />
        </button>
      </div>
      {draft.body.length > 400 && (
        <span className="text-right text-xs text-[#6b6f78]">{draft.body.length}/500</span>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
