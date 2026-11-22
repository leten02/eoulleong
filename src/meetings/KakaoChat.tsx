import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowDown, ArrowUp, Flag, MessageCircle, Trash2 } from "lucide-react";
import { FriendAvatar } from "../characters/FriendAvatar";
import { conversationQuestions } from "../characters/persona";
import { askReport } from "../safety/Safety";
import Modal from "../ui/Modal";
import TeongEmpty from "../ui/TeongEmpty";
import type { CommunityMessage } from "../api/community-types";
import "./kakao-chat.css";

const KST = "Asia/Seoul";
const dayKey = (iso: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: KST }).format(new Date(iso));
const dayLabel = (iso: string) =>
  new Intl.DateTimeFormat("ko-KR", {
    timeZone: KST,
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(new Date(iso));
const clock = (iso: string) =>
  new Intl.DateTimeFormat("ko-KR", { timeZone: KST, hour: "numeric", minute: "2-digit" }).format(
    new Date(iso),
  );
const minuteKey = (iso: string) => iso.slice(0, 16);

// One row per message, grouped like a messenger: name and face once per run, time on the run's last bubble.
type Row = {
  m: CommunityMessage;
  day?: string;
  first: boolean;
  last: boolean;
  unreadMark: boolean;
};
export function chatRows(messages: CommunityMessage[], readAt?: string | null): Row[] {
  let marked = false;
  return messages.map((m, i) => {
    const prev = messages[i - 1],
      next = messages[i + 1];
    const newDay = !prev || dayKey(prev.createdAt) !== dayKey(m.createdAt);
    const samePrev =
      !!prev &&
      !newDay &&
      prev.senderId === m.senderId &&
      minuteKey(prev.createdAt) === minuteKey(m.createdAt);
    const sameNext =
      !!next &&
      dayKey(next.createdAt) === dayKey(m.createdAt) &&
      next.senderId === m.senderId &&
      minuteKey(next.createdAt) === minuteKey(m.createdAt);
    const unreadMark = !marked && !!readAt && !m.isMine && m.createdAt > readAt && i > 0;
    if (unreadMark) marked = true;
    return {
      m,
      day: newDay ? dayLabel(m.createdAt) : undefined,
      first: !samePrev,
      last: !sameNext,
      unreadMark,
    };
  });
}

export default function KakaoChat({
  messages,
  activity,
  readAt,
  busy,
  error,
  onSend,
  onDelete,
  onSeen,
}: {
  messages: CommunityMessage[];
  activity: string;
  readAt?: string | null;
  busy: boolean;
  error: string;
  onSend: (body: string, clientId: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
  onSeen: () => void;
}) {
  const [draft, setDraft] = useState(""),
    [picked, setPicked] = useState<CommunityMessage | null>(null),
    [jump, setJump] = useState(false),
    [topic, setTopic] = useState(0);
  // The "여기까지 읽었어요" line stays where it was when the room opened.
  const [openedReadAt] = useState(readAt ?? null);
  const end = useRef<HTMLDivElement>(null),
    input = useRef<HTMLTextAreaElement>(null),
    pending = useRef<{ body: string; id: string } | null>(null),
    first = useRef(true);
  const lastId = messages.at(-1)?.id;
  const scroller = () => end.current?.closest(".app-body") as HTMLElement | null;
  const nearBottom = () => {
    const s = scroller();
    return !s || s.scrollHeight - s.scrollTop - s.clientHeight < 160;
  };
  useEffect(() => {
    const mine = messages.at(-1)?.isMine;
    if (first.current || mine || nearBottom()) {
      end.current?.scrollIntoView({ block: "end", behavior: first.current ? "instant" : "smooth" });
      setJump(false);
    } else setJump(true);
    first.current = false;
    if (!document.hidden) onSeen();
  }, [lastId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const s = scroller();
    if (!s) return;
    const on = () => {
      if (nearBottom()) setJump(false);
    };
    s.addEventListener("scroll", on, { passive: true });
    return () => s.removeEventListener("scroll", on);
  }, []);
  const questions = conversationQuestions(activity, "");
  async function send(e?: FormEvent) {
    e?.preventDefault();
    const body = draft.trim();
    if (!body || busy) return;
    if (pending.current?.body !== body) pending.current = { body, id: crypto.randomUUID() };
    if (await onSend(body, pending.current.id)) {
      setDraft((v) => (v.trim() === body ? "" : v));
      pending.current = null;
      input.current?.focus();
    }
  }
  function keyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // PC: Enter sends, Shift+Enter breaks the line. Phones keep Enter as a line break and use the button.
    if (
      e.key === "Enter" &&
      !e.shiftKey &&
      !e.nativeEvent.isComposing &&
      matchMedia("(pointer:fine)").matches
    ) {
      e.preventDefault();
      void send();
    }
  }
  const rows = chatRows(messages, openedReadAt);
  return (
    <section className="kchat" aria-label="대화방">
      <div className="kchat-log" role="log" aria-live="polite" aria-label="같은 모임의 대화">
        {!messages.length ? (
          <div className="kchat-empty">
            <TeongEmpty compact word="조용" line="첫 인사를 남겨 주세요" />
            <button
              type="button"
              className="kchat-topic"
              onClick={() => {
                setDraft(questions[topic % questions.length]);
                setTopic((t) => t + 1);
                input.current?.focus();
              }}
            >
              <MessageCircle size={15} />
              {questions[topic % questions.length]}
            </button>
          </div>
        ) : (
          rows.map(({ m, day, first: start, last, unreadMark }) => (
            <div key={m.id} className="kchat-item">
              {day && (
                <p className="kchat-day">
                  <span>{day}</span>
                </p>
              )}
              {unreadMark && (
                <p className="kchat-unread-line">
                  <span>여기까지 읽었어요</span>
                </p>
              )}
              <div
                className={`kchat-row ${m.isMine ? "is-mine" : "is-other"}${start ? " is-start" : ""}`}
              >
                {!m.isMine && (
                  <span className="kchat-face">
                    {start && <FriendAvatar tone={m.avatar} accessory={m.accessory} />}
                  </span>
                )}
                <div className="kchat-col">
                  {!m.isMine && start && <strong className="kchat-name">{m.name}</strong>}
                  <div className="kchat-line">
                    <button
                      type="button"
                      className="kchat-bubble"
                      onClick={() => setPicked(m)}
                      aria-label={`${m.isMine ? "내" : m.name} 메시지: ${m.body}`}
                    >
                      {m.body}
                    </button>
                    {last && <time dateTime={m.createdAt}>{clock(m.createdAt)}</time>}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
        <div ref={end} />
      </div>
      {jump && (
        <button
          type="button"
          className="kchat-jump"
          onClick={() => {
            end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
            setJump(false);
          }}
        >
          새 메시지
          <ArrowDown size={15} />
        </button>
      )}
      <form className="kchat-input" onSubmit={send}>
        <label className="sr-only" htmlFor="kchat-text">
          메시지
        </label>
        <textarea
          id="kchat-text"
          ref={input}
          rows={1}
          maxLength={500}
          value={draft}
          placeholder="메시지 보내기"
          onKeyDown={keyDown}
          onChange={(e) => {
            setDraft(e.target.value);
            e.target.style.height = "auto";
            e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
          }}
        />
        <button
          type="submit"
          className="kchat-send"
          aria-label="보내기"
          disabled={busy || !draft.trim()}
        >
          <ArrowUp size={20} />
        </button>
      </form>
      {error && (
        <p className="form-error kchat-error" role="alert">
          {error}
        </p>
      )}
      {picked && (
        <Modal
          title={picked.isMine ? "내 메시지" : `${picked.name}의 메시지`}
          onClose={() => setPicked(null)}
        >
          <p className="kchat-picked">{picked.body}</p>
          <div className="kchat-actions">
            {picked.canDelete && (
              <button
                type="button"
                className="btn danger"
                disabled={busy}
                onClick={async () => {
                  if (await onDelete(picked.id)) setPicked(null);
                }}
              >
                <Trash2 size={16} />
                지우기
              </button>
            )}
            {!picked.isMine && (
              <button
                type="button"
                className="btn outlined"
                onClick={() => {
                  askReport({
                    kind: "message",
                    targetId: picked.id,
                    name: `${picked.name}: ${picked.body.slice(0, 40)}`,
                  });
                  setPicked(null);
                }}
              >
                <Flag size={16} />
                신고하기
              </button>
            )}
            <button
              type="button"
              className="btn outlined"
              onClick={() => {
                void navigator.clipboard?.writeText(picked.body).catch(() => undefined);
                setPicked(null);
              }}
            >
              복사하기
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
