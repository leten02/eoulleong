import { useState, type FormEvent } from "react";
import { communityApi } from "../api/community-api";
import { CharacterPrompt } from "../ui/GuidedSheet";
import { feedbackSentKey } from "./FeedbackInvite";
import "./feedback.css";

export const feedbackKinds = [
  { id: "idea", label: "이런 게 있으면 좋겠어요" },
  { id: "problem", label: "불편했어요" },
  { id: "good", label: "좋았어요" },
] as const;
type Kind = (typeof feedbackKinds)[number]["id"];

/**
 * /feedback: one link that anyone (logged in or not) can open to leave a suggestion,
 * a problem or something they liked. Operators read them in 운영 관리.
 */
export default function FeedbackPage({ signedIn }: { signedIn: boolean }) {
  const [kind, setKind] = useState<Kind>("idea");
  const [body, setBody] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const trimmed = body.trim();
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!trimmed || busy) return;
    setBusy(true);
    setError("");
    try {
      const from = new URLSearchParams(location.search).get("from") || "";
      await communityApi("feedback.send", { kind, body: trimmed, contact, page: from });
      setSent(true);
      try {
        localStorage.setItem(feedbackSentKey, String(Date.now()));
      } catch {}
    } catch (err) {
      setError(err instanceof Error ? err.message : "보내지 못했어요. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }
  if (sent)
    return (
      <section className="feedback-page" aria-live="polite">
        <CharacterPrompt text="고마워요! 남겨 주신 의견은 운영팀이 하나씩 읽어요." />
        <button
          type="button"
          className="btn outlined full"
          onClick={() => {
            setSent(false);
            setBody("");
          }}
        >
          하나 더 남기기
        </button>
      </section>
    );
  return (
    <form className="feedback-page" onSubmit={submit}>
      <CharacterPrompt text="어울렁을 쓰면서 든 생각, 편하게 남겨 주세요." />
      <fieldset className="feedback-kinds">
        <legend className="sr-only">의견 종류</legend>
        {feedbackKinds.map((k) => (
          <button
            key={k.id}
            type="button"
            aria-pressed={kind === k.id}
            onClick={() => setKind(k.id)}
          >
            {k.label}
          </button>
        ))}
      </fieldset>
      <label className="feedback-field">
        <span>내용</span>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={1000}
          rows={6}
          required
          placeholder="예: 퇴근 시간에 맞는 모임이 더 많았으면 좋겠어요."
        />
        <small>{body.length}/1000</small>
      </label>
      {!signedIn && (
        <label className="feedback-field">
          <span>답장 받을 연락처 (선택)</span>
          <input
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            maxLength={100}
            placeholder="이메일이나 인스타 아이디"
            autoComplete="email"
          />
        </label>
      )}
      <p className="feedback-note">
        {signedIn
          ? "로그인한 이름과 함께 운영팀에게만 보여요."
          : "로그인 없이 보낼 수 있어요. 운영팀에게만 보여요."}
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn primary full" disabled={!trimmed || busy}>
        {busy ? "보내고 있어요…" : "보내기"}
      </button>
    </form>
  );
}
