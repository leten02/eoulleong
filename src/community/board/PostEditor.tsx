import { useEffect, useState, type FormEvent } from "react";
import SelectField from "../../ui/SelectField";
import DisabledHint from "../../ui/DisabledHint";
import { ArrowRight, ChevronDown } from "lucide-react";
import { FriendAvatar } from "../../characters/FriendAvatar";
import Modal from "../../ui/Modal";
import { communityApi } from "../../api/community-api";
import type { BoardPost, CommunityUser, PostCategory } from "../../api/community-types";
import { labels, emptyPolicy, errorText } from "./shared";
export default function PostEditor({
  user,
  category,
  initial,
  recap,
  onClose,
  onSaved,
}: {
  user: CommunityUser;
  category: PostCategory;
  initial: BoardPost | null;
  recap?: { id: string; title: string; activity: string };
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const draftKey = initial?.id || (recap ? `recap:${recap.id}` : category);
  const storageKey = `eoulleong-board-draft:${user.id}:${draftKey}`;
  const [draft, setDraft] = useState(() => {
    const d = {
      category,
      title: initial?.title || recap?.title.slice(0, 100) || "",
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
              : !recap && saved.draft.category === "wish"
                ? "wish"
                : "story",
          policy: { ...emptyPolicy, ...saved.draft.policy },
        };
    } catch {}
    return d;
  });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [official, setOfficial] = useState(false);
  const canPostOfficial = user.role === "admin" && !initial && category !== "policy";
  const quick = category !== "policy";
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
        ...(canPostOfficial && official ? { official: true } : {}),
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
      variant={quick ? "guided" : "default"}
      title={
        initial
          ? "글 수정"
          : category === "policy"
            ? "청년 정책 등록"
            : recap
              ? "모임 후기 남기기"
              : "새 이야기"
      }
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      {quick ? (
        <form className="guided-flow board-quick-editor" onSubmit={submit}>
          <div className="guided-body">
            {recap && (
              <div className="board-recap-context">
                <span>{recap.activity}</span>
                <strong>{recap.title}</strong>
              </div>
            )}
            <div className="board-quick-entry">
              <FriendAvatar tone={draft.avatar} />
              <div>
                {initial || user.lastPersona?.name ? (
                  <strong>{initial?.author.name || draft.name}</strong>
                ) : (
                  <label className="board-quick-name">
                    <span className="sr-only">표시할 별명</span>
                    <input
                      required
                      maxLength={12}
                      placeholder="별명 입력"
                      value={draft.name}
                      onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    />
                  </label>
                )}
                <textarea
                  aria-label="글 내용"
                  required
                  rows={5}
                  maxLength={2000}
                  placeholder={
                    recap
                      ? "어떤 모임이었나요? 다시 가고 싶은 이유를 남겨 주세요."
                      : draft.category === "wish"
                        ? "함께 주문하고 싶은 게 있나요?"
                        : "동네에 어떤 이야기를 남길까요?"
                  }
                  value={draft.body}
                  onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                />
              </div>
            </div>
            <details className="board-quick-options" open={!!initial?.title || undefined}>
              <summary>
                글 옵션 <ChevronDown size={16} />
              </summary>
              {!recap && (
                <label>
                  글 종류
                  <SelectField
                    value={draft.category}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        category: e.target.value === "wish" ? "wish" : "story",
                      })
                    }
                  >
                    <option value="story">{labels.story}</option>
                    <option value="wish">{labels.wish}</option>
                  </SelectField>
                </label>
              )}
              <label>
                제목 · 선택
                <input
                  maxLength={100}
                  placeholder="비워 두면 첫 줄이 제목이 돼요"
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                />
              </label>
              {!initial && user.lastPersona?.name && (
                <label>
                  표시할 별명
                  <input
                    maxLength={12}
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  />
                </label>
              )}
            </details>
            {canPostOfficial && (
              <label className="board-official-toggle">
                <input
                  type="checkbox"
                  checked={official}
                  onChange={(e) => setOfficial(e.target.checked)}
                />
                운영팀 공지로 올리기
                <small>
                  작성자가 "운영팀"으로 보이고, 관리자 화면에서 맨 위에 고정할 수 있어요.
                </small>
              </label>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </div>
          <div className="guided-actions board-quick-actions">
            <DisabledHint
              reason={
                !busy &&
                !!draft.body.trim() &&
                !initial &&
                !draft.name.trim() &&
                "별명을 적으면 게시할 수 있어요."
              }
            />
            <span className="board-character-count">{draft.body.length}/2000</span>
            <button
              className="btn primary"
              disabled={busy || !draft.body.trim() || (!initial && !draft.name.trim())}
            >
              {busy ? "저장 중…" : initial ? "수정 저장" : "게시하기"}
            </button>
          </div>
        </form>
      ) : (
        <form className="board-editor profile-form" onSubmit={submit}>
          <label>
            제목
            <input
              required
              minLength={2}
              maxLength={100}
              placeholder="예: 옥천군 청년 월세 지원"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </label>
          <label>
            정책 안내
            <textarea
              required
              rows={6}
              maxLength={2000}
              placeholder="지원 내용과 금액, 모집 시기를 짧게 정리해 주세요"
              value={draft.body}
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            />
          </label>
          <span className="board-character-count">{draft.body.length}/2000</span>
          <label>
            신청 대상
            <textarea
              required
              maxLength={300}
              rows={2}
              placeholder="예: 옥천군 거주 19~39세 청년"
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
            공식 안내 링크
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
            안내 사진 · 선택
            <SelectField
              value={draft.policy.cover || ""}
              onChange={(e) => {
                const cover = e.target.value;
                if (
                  cover === "" ||
                  cover === "youth-center" ||
                  cover === "jobs" ||
                  cover === "rent"
                )
                  setDraft({
                    ...draft,
                    policy: { ...draft.policy, cover: cover || undefined },
                  });
              }}
            >
              <option value="">사진 없음</option>
              <option value="youth-center">공유 공간</option>
              <option value="jobs">취업 상담</option>
              <option value="rent">주거</option>
            </SelectField>
          </label>
          <label>
            신청 안내 링크 · 선택
            <input
              type="url"
              pattern="https://.*"
              placeholder="https://"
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
              placeholder="예: 옥천군 성장정책과 043-730-0000"
              value={draft.policy.contact}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  policy: { ...draft.policy, contact: e.target.value },
                })
              }
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button
            className="btn primary full"
            disabled={busy || !draft.body.trim() || (!initial && !draft.name.trim())}
          >
            {busy ? "저장하고 있어요…" : initial ? "수정 저장" : "정책 등록하기"}
            <ArrowRight size={17} />
          </button>
        </form>
      )}
    </Modal>
  );
}
