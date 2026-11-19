import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { FriendAvatar } from "../FriendAvatar";
import Modal from "../Modal";
import { communityApi } from "../community-api";
import type {
  BoardPost,
  CommunityUser,
  PostCategory,
} from "../community-types";
import { labels, emptyPolicy, errorText } from "./shared";
export default function PostEditor({
  user,
  category,
  initial,
  onClose,
  onSaved,
}: {
  user: CommunityUser;
  category: PostCategory;
  initial: BoardPost | null;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const storageKey = `eoulleong-board-draft:${user.id}:${initial?.id || category}`;
  const [draft, setDraft] = useState(() => {
    const d = {
      category,
      title: initial?.title || "",
      body: initial?.body || "",
      name: user.lastPersona?.name || (category === "policy" ? "운영자" : ""),
      avatar: user.lastPersona?.avatar || "grape",
      policy: initial?.policy || { ...emptyPolicy },
      clientId: crypto.randomUUID(),
    };
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || "null");
      if (
        saved?.expiresAt > Date.now() &&
        saved.expiresAt < Date.now() + 1800001 &&
        typeof saved.draft?.body === "string" &&
        typeof saved.draft?.name === "string" &&
        /^[a-f0-9-]{36}$/i.test(saved.draft.clientId || "")
      )
        return {
          ...d,
          ...saved.draft,
          category:
            category === "policy"
              ? "policy"
              : saved.draft.category === "wish"
                ? "wish"
                : "story",
          policy: { ...emptyPolicy, ...saved.draft.policy },
        };
    } catch {}
    return d;
  });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({ draft, expiresAt: Date.now() + 1800000 }),
      );
    } catch {}
  }, [storageKey, draft]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const data = {
        ...draft,
        persona: {
          name: draft.name,
          avatar: draft.avatar,
          accessory: "wave",
          nameMode: "nickname",
          mood: "",
        },
        ...(initial ? { postId: initial.id } : {}),
      };
      const result = await communityApi<{ id: string }>(
        initial ? "board.update" : "board.create",
        data,
      );
      try {
        sessionStorage.removeItem(storageKey);
      } catch {}
      onSaved(result.id);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={
        initial
          ? "글 수정"
          : category === "policy"
            ? "청년 정책 등록"
            : "새 이야기"
      }
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form className="board-editor profile-form" onSubmit={submit}>
        {category !== "policy" && (
          <div className="board-filters" aria-label="작성할 글 종류">
            {(["story", "wish"] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={draft.category === c}
                onClick={() => setDraft({ ...draft, category: c })}
              >
                {labels[c]}
              </button>
            ))}
          </div>
        )}
        {!initial && (
          <div className="board-editor-persona">
            <div
              className="board-character-choices"
              aria-label="글에 표시할 캐릭터"
            >
              {(["grape", "apricot", "sage"] as const).map((tone) => (
                <button
                  key={tone}
                  type="button"
                  aria-label={
                    tone === "grape"
                      ? "포동이"
                      : tone === "apricot"
                        ? "살구빛 포동이"
                        : "연두빛 포동이"
                  }
                  aria-pressed={draft.avatar === tone}
                  onClick={() => setDraft({ ...draft, avatar: tone })}
                >
                  <FriendAvatar tone={tone} />
                </button>
              ))}
            </div>
            <label>
              표시할 별명
              <input
                required
                maxLength={12}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </label>
          </div>
        )}
        <label>
          제목{category !== "policy" && " · 선택"}
          <input
            required={category === "policy"}
            minLength={category === "policy" ? 2 : undefined}
            maxLength={100}
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
        </label>
        <label>
          {category === "policy" ? "정책 안내" : "이야기"}
          <textarea
            required
            rows={6}
            maxLength={2000}
            value={draft.body}
            onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            placeholder={
              draft.category === "wish"
                ? "같이 주문하고 싶은 것, 필요한 동네나 시간을 편하게 적어 주세요."
                : "어떤 이야기를 나누고 싶나요?"
            }
          />
        </label>
        <span className="board-character-count">{draft.body.length}/2000</span>
        {category === "policy" && (
          <>
            <label>
              신청 대상
              <textarea
                required
                maxLength={300}
                rows={2}
                value={draft.policy.eligibility}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    policy: { ...draft.policy, eligibility: e.target.value },
                  })
                }
              />
            </label>
            <label>
              공식 공고 링크
              <input
                required
                type="url"
                pattern="https://.*"
                placeholder="https://"
                value={draft.policy.sourceUrl}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    policy: { ...draft.policy, sourceUrl: e.target.value },
                  })
                }
              />
            </label>
            <label>
              신청 안내 링크 · 선택
              <input
                type="url"
                pattern="https://.*"
                value={draft.policy.applyUrl}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    policy: { ...draft.policy, applyUrl: e.target.value },
                  })
                }
              />
            </label>
            <label>
              신청 마감일 · 선택
              <input
                type="date"
                value={draft.policy.deadline}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    policy: { ...draft.policy, deadline: e.target.value },
                  })
                }
              />
            </label>
            <label>
              문의처 · 선택
              <input
                maxLength={160}
                value={draft.policy.contact}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    policy: { ...draft.policy, contact: e.target.value },
                  })
                }
              />
            </label>
          </>
        )}
        <p className="board-editor-note">
          글과 별명은 커뮤니티에 공개돼요.
          {draft.category === "wish"
            ? " 이 글은 실제 주문 신청과 별개예요."
            : ""}
        </p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button
          className="btn primary full"
          disabled={
            busy || !draft.body.trim() || (!initial && !draft.name.trim())
          }
        >
          {busy
            ? "저장하고 있어요…"
            : initial
              ? "수정 저장"
              : category === "policy"
                ? "정책 등록하기"
                : "올리기"}
          <ArrowRight size={17} />
        </button>
      </form>
    </Modal>
  );
}
