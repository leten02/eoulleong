import { useEffect, useRef, useState } from "react";
import DisabledHint from "../../ui/DisabledHint";
import { ArrowRight, ArrowUp, Pencil } from "lucide-react";
import { FriendAvatar } from "../../characters/FriendAvatar";
import Modal from "../../ui/Modal";
import { communityApi } from "../../api/community-api";
import { StartCoordination } from "../coordination/CoordinationForms";
import { guessActivity } from "../coordination/activities";
import type { CommunityUser } from "../../api/community-types";
import "./greetings.css";

type Turn = { role: "user" | "assistant"; content: string };
type Draft = { title: string; body: string; activity: string };

export default function ProposalChat({
  user,
  onClose,
  onSaved,
}: {
  user: CommunityUser;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editingDraft, setEditingDraft] = useState(false);
  const [review, setReview] = useState(false);
  const [name, setName] = useState(user.lastPersona?.name ?? "");
  const [clientId] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const content = useRef<HTMLDivElement>(null);
  const titleField = useRef<HTMLInputElement>(null);
  const draftIsReady =
    !!draft && draft.title.trim().length >= 2 && !!draft.body.trim();
  useEffect(() => {
    if (!turns.length || review) return;
    const area = content.current;
    if (area) area.scrollTop = area.scrollHeight;
  }, [turns, review]);
  useEffect(() => {
    if (!review && editingDraft) titleField.current?.focus();
  }, [editingDraft, review]);

  async function chat() {
    if (busy || !input.trim()) return;
    setBusy(true);
    setError("");
    const sent = input.trim();
    const next: Turn[] = [...turns, { role: "user", content: sent }];
    // Show my message and the typing dots right away; restore it if sending fails.
    setTurns(next);
    setInput("");
    try {
      const reply = await communityApi<{ reply: string; draft: Draft | null }>(
        "greeting.draft",
        {
          turns: next.slice(-7),
        },
      );
      setTurns([...next, { role: "assistant", content: reply.reply }]);
      setDraft(reply.draft);
      setEditingDraft(false);
    } catch (e) {
      setTurns(turns);
      setInput(sent);
      setError(e instanceof Error ? e.message : "다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  async function publish(plan: Record<string, unknown>) {
    if (!draft || busy) return false;
    setBusy(true);
    setError("");
    try {
      const { id } = await communityApi<{ id: string }>("greeting.propose", {
        clientId,
        plan,
        body: draft.body,
        persona: { name, avatar: user.lastPersona?.avatar ?? "grape" },
      });
      onSaved(id);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "제안을 올리지 못했어요.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      variant="guided"
      title={review ? "약속 조건 확인" : "포동이와 약속 제안"}
      onClose={() => !busy && onClose()}
    >
      {review && draft ? (
        <StartCoordination
          post={draft}
          initialActivity={draft.activity}
          titleFixed
          busy={busy}
          error={error}
          onSubmit={publish}
          onBack={() => {
            setReview(false);
            setError("");
          }}
          submitLabel="제안 올리고 시간 모으기"
        />
      ) : (
        <section className="guided-flow podongi-proposal">
          <div className="guided-body" ref={content}>
            <ol className="greeting-log" aria-label="포동이와 나눈 대화">
              <li className="is-podongi has-face">
                <FriendAvatar tone="grape" />
                <strong>포동이</strong>
                <p>어떤 모임을 열어 볼까요? 하고 싶은 것과 동네를 알려 주세요.</p>
              </li>
              {turns.map((turn, i) =>
                turn.role === "user" ? (
                  <li key={i} className="is-mine">
                    <p>{turn.content}</p>
                  </li>
                ) : (
                  <li key={i} className="is-podongi has-face">
                    <FriendAvatar tone="grape" />
                    <strong>포동이</strong>
                    <p>{turn.content}</p>
                  </li>
                ),
              )}
              {busy && !draft && (
                <li className="is-podongi has-face is-typing">
                  <FriendAvatar tone="grape" />
                  <strong>포동이</strong>
                  <p aria-label="포동이가 답하는 중">
                    <span />
                    <span />
                    <span />
                  </p>
                </li>
              )}
            </ol>
            {draft && (
              <form
                id="proposal-review"
                className="proposal-review"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!draftIsReady || !name.trim() || busy) return;
                  setEditingDraft(false);
                  setReview(true);
                  setError("");
                }}
              >
                <div className="proposal-draft-card">
                  <div className="proposal-draft-heading">
                    <span>약속 초안</span>
                    {!editingDraft && (
                      <button
                        className="text-link"
                        type="button"
                        onClick={() => setEditingDraft(true)}
                      >
                        <Pencil size={15} aria-hidden="true" /> 수정
                      </button>
                    )}
                  </div>
                  {editingDraft ? (
                    <div className="proposal-draft-fields">
                      <label>
                        제안 제목
                        <input
                          ref={titleField}
                          placeholder="예: 퇴근하고 옥천역 근처에서 커피"
                          value={draft.title}
                          required
                          minLength={2}
                          maxLength={80}
                          onChange={(e) =>
                            setDraft({ ...draft, title: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        소개
                        <textarea
                          placeholder="무엇을 하는지, 누구와 함께하고 싶은지 적어 주세요"
                          value={draft.body}
                          required
                          maxLength={400}
                          rows={3}
                          onChange={(e) =>
                            setDraft({ ...draft, body: e.target.value })
                          }
                        />
                      </label>
                      <button
                        type="button"
                        className="text-link"
                        disabled={!draftIsReady}
                        onClick={() => setEditingDraft(false)}
                      >
                        수정 완료
                      </button>
                    </div>
                  ) : (
                    <div className="proposal-draft-preview">
                      <h3>{draft.title}</h3>
                      <p>{draft.body}</p>
                    </div>
                  )}
                </div>
                {(!user.lastPersona?.name || editingDraft) && (
                  <label className="proposal-draft-name">
                    내 별명
                    <input
                      placeholder="이번 약속에서 쓸 별명"
                      value={name}
                      required
                      maxLength={12}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </label>
                )}
              </form>
            )}
          </div>
          <footer className="guided-actions">
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {draft ? (
              <>
                <DisabledHint
                  reason={
                    !busy &&
                    (!draftIsReady
                      ? "제안 제목과 소개를 채워 주세요."
                      : !name.trim() && "내 별명을 적어 주세요.")
                  }
                />
                <button
                  form="proposal-review"
                  className="btn primary full"
                  disabled={busy || !name.trim() || !draftIsReady}
                >
                  후보 시간 고르기
                  <ArrowRight size={16} />
                </button>
                <button
                  className="text-link"
                  type="button"
                  onClick={() => {
                    setDraft(null);
                    setEditingDraft(false);
                  }}
                >
                  포동이와 더 이야기하기
                </button>
              </>
            ) : (
              <>
                <form
                  className="greeting-composer"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void chat();
                  }}
                >
                  <input
                    aria-label="포동이에게 약속 이야기하기"
                    value={input}
                    maxLength={400}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="메시지 보내기"
                  />
                  <button
                    type="submit"
                    aria-label="보내기"
                    disabled={busy || !input.trim()}
                  >
                    <ArrowUp size={20} />
                  </button>
                </form>
                {busy ? null : (
                  <button
                    className="text-link"
                    type="button"
                    onClick={() => {
                      const body =
                        input.trim() ||
                        [...turns].reverse().find((t) => t.role === "user")
                          ?.content ||
                        "";
                      setDraft({
                        title: "",
                        body,
                        activity: guessActivity(body),
                      });
                      setEditingDraft(true);
                    }}
                  >
                    직접 초안 쓰기
                  </button>
                )}
              </>
            )}
          </footer>
        </section>
      )}
    </Modal>
  );
}
