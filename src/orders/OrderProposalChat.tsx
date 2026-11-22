import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUp, Check } from "lucide-react";
import { CharacterPrompt } from "../ui/GuidedSheet";
import SavedIdentity from "../characters/SavedIdentity";
import DisabledHint from "../ui/DisabledHint";
import { FriendAvatar } from "../characters/FriendAvatar";
import { emptyPersona, type ParticipationPersona } from "../characters/persona";
import { communityApi } from "../api/community-api";
import { orderTemplate, type OrderTemplateId } from "./shared-orders";
import { CreateOrderForm, type OrderDraft } from "./CreateOrderForm";
import type { CommunityUser } from "../api/community-types";
import "../community/greetings/greetings.css";

type Turn = { role: "user" | "assistant"; content: string };
const filledLabels: [keyof OrderDraft, string][] = [
  ["item", "받을 것"],
  ["options", "메뉴"],
  ["unitPrice", "가격"],
  ["minimum", "최소"],
  ["maximum", "최대"],
  ["date", "날짜"],
  ["start", "시간"],
  ["deadline", "마감"],
  ["place", "장소"],
  ["supplier", "가게"],
];
const ready = (d: OrderDraft) =>
  d.item !== undefined &&
  (d.unitPrice !== undefined || (d.options?.length || 0) >= 2) &&
  d.minimum !== undefined;

// Group-order proposal as a messenger chat: Podongi opens, I answer, the filled form comes last.
export default function OrderProposalChat({
  kind,
  user,
  busy,
  mapsKey,
  onSubmit,
}: {
  kind: OrderTemplateId;
  user: CommunityUser;
  busy: boolean;
  mapsKey: string;
  onSubmit: (data: Record<string, unknown>) => Promise<boolean>;
}) {
  const [persona, setPersona] = useState<ParticipationPersona>(user.lastPersona || emptyPersona());
  const [step, setStep] = useState<"who" | "chat" | "form">(
    user.lastPersona?.name ? "chat" : "who",
  );
  const [turns, setTurns] = useState<Turn[]>([]),
    [input, setInput] = useState(""),
    [draft, setDraft] = useState<OrderDraft>({}),
    [thinking, setThinking] = useState(false),
    [error, setError] = useState("");
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [turns, thinking]);
  const opening =
    kind === "split"
      ? "어떤 반쪽 주문을 열까요? 메뉴랑 1인분 가격부터 알려 주세요."
      : "어떤 서비스를 함께 받을까요? 서비스랑 1건 가격부터 알려 주세요.";
  async function send() {
    const text = input.trim();
    if (!text || thinking) return;
    const next: Turn[] = [...turns, { role: "user", content: text }];
    setTurns(next);
    setInput("");
    setThinking(true);
    setError("");
    try {
      const reply = await communityApi<{ reply: string; draft: OrderDraft }>("order.draft", {
        kind,
        turns: [{ role: "assistant", content: opening }, ...next].slice(-12),
      });
      setDraft((d) => ({ ...d, ...reply.draft }));
      setTurns([...next, { role: "assistant", content: reply.reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "포동이와 연결하지 못했어요.");
    } finally {
      setThinking(false);
    }
  }

  if (step === "form")
    return (
      <div className="guided-body order-chat-form">
        <button type="button" className="text-link order-chat-back" onClick={() => setStep("chat")}>
          ← 포동이와 더 이야기하기
        </button>
        <CreateOrderForm
          kind={kind}
          user={user}
          busy={busy}
          mapsKey={mapsKey}
          onSubmit={onSubmit}
          initial={draft}
          initialPersona={persona}
        />
      </div>
    );

  if (step === "who")
    return (
      <section className="guided-flow order-chat">
        <div className="guided-body">
          <CharacterPrompt text="어떤 나로 제안할까요?" />
          <div className="profile-form">
            <div className="form-card">
              <SavedIdentity
                value={persona}
                onChange={setPersona}
                previous={user.lastPersona || undefined}
                nameLabel="대기실에서 쓸 별명"
              />
            </div>
          </div>
        </div>
        <footer className="guided-actions">
          <DisabledHint reason={!persona.name.trim() && "대기실에서 쓸 별명을 적어 주세요."} />
          <button
            className="btn primary full"
            disabled={!persona.name.trim()}
            onClick={() => setStep("chat")}
          >
            다음
            <ArrowRight size={17} />
          </button>
        </footer>
      </section>
    );

  const filled = filledLabels.filter(([key]) => draft[key] !== undefined);
  const podongi = (content: string, key: string | number, extra?: React.ReactNode) => (
    <li key={key} className="is-podongi has-face">
      <FriendAvatar tone="grape" />
      <strong>포동이</strong>
      <p>{content}</p>
      {extra}
    </li>
  );
  return (
    <section className="guided-flow order-chat">
      <div className="guided-body" ref={log}>
        <div className="chat-top">
          <button type="button" className="text-link" onClick={() => setStep("form")}>
            직접 입력
          </button>
        </div>
        <ol className="greeting-log" aria-label={`포동이와 ${orderTemplate(kind).label} 이야기`}>
          {podongi(opening, "opening")}
          {turns.map((turn, i) =>
            turn.role === "user" ? (
              <li key={i} className="is-mine">
                <p>{turn.content}</p>
              </li>
            ) : (
              podongi(
                turn.content,
                i,
                i === turns.length - 1 && ready(draft) ? (
                  <button
                    type="button"
                    className="btn primary chat-action"
                    onClick={() => setStep("form")}
                  >
                    이대로 확인하기
                    <ArrowRight size={16} />
                  </button>
                ) : undefined,
              )
            ),
          )}
          {thinking && (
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
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <footer className="guided-actions">
        {filled.length > 0 && (
          <div className="chat-chips" aria-label="채운 항목">
            {filled.map(([key, label]) => (
              <span key={key}>
                <Check size={12} />
                {label}
              </span>
            ))}
          </div>
        )}
        <form
          className="greeting-composer"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <input
            aria-label="포동이에게 보내기"
            value={input}
            maxLength={400}
            onChange={(e) => setInput(e.target.value)}
            placeholder="메시지 보내기"
          />
          <button type="submit" aria-label="보내기" disabled={thinking || !input.trim()}>
            <ArrowUp size={20} />
          </button>
        </form>
      </footer>
    </section>
  );
}
