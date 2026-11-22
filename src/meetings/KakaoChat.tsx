import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowDown, ArrowUp, Flag, MessageCircle, Trash2 } from "lucide-react";
import { FriendAvatar } from "../characters/FriendAvatar";
import { conversationQuestions } from "../characters/persona";
import { askReport } from "../safety/Safety";
import Modal from "../ui/Modal";
import TeongEmpty from "../ui/TeongEmpty";
import type { CommunityMessage } from "../api/community-types";
import "./chat-page.css";
import { clockTime, dayKey, dayLabel } from "../lib/time";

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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nearBottom only reads the scroller; one listener for the life of the chat.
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
    <section
      className="kchat relative -mx-5 flex min-h-[calc(100dvh-260px)] flex-col rounded-t-[24px] bg-[#f3f1f7] px-4 pt-3 lg:mx-0 lg:min-h-[calc(100dvh-300px)] lg:rounded-[24px] lg:px-6 lg:pt-4"
      aria-label="대화방"
    >
      <div
        className="kchat-log flex flex-1 flex-col pb-3"
        role="log"
        aria-live="polite"
        aria-label="같은 모임의 대화"
      >
        {!messages.length ? (
          <div className="kchat-empty flex flex-col items-center gap-2 py-6">
            <TeongEmpty compact word="조용" line="첫 인사를 남겨 주세요" />
            <button
              type="button"
              className="kchat-topic inline-flex min-h-11 items-center gap-1.5 rounded-full border-0 bg-white px-4 py-2.5 text-sm leading-normal font-semibold text-[#4a3357] shadow-[0_1px_2px_rgb(30_20_40/8%)]"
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
            <div key={m.id} className="kchat-item contents">
              {day && (
                <p className="kchat-day mt-4 mb-2.5 flex justify-center">
                  <span className="rounded-full bg-[rgb(255_255_255/75%)] px-3 py-1 text-xs leading-normal font-semibold text-[#6b6f78]">
                    {day}
                  </span>
                </p>
              )}
              {unreadMark && (
                <p className="kchat-unread-line mt-4 mb-2.5 flex items-center justify-center gap-2.5 before:h-px before:flex-1 before:bg-[#d9cfe2] before:content-[''] after:h-px after:flex-1 after:bg-[#d9cfe2] after:content-['']">
                  <span className="text-xs leading-normal font-semibold text-[var(--primary,#7b3694)]">
                    여기까지 읽었어요
                  </span>
                </p>
              )}
              <div
                className={`kchat-row flex items-start gap-2 ${m.isMine ? "is-mine justify-end" : "is-other"} ${start ? "is-start mt-3" : "mt-[3px]"}`}
              >
                {!m.isMine && (
                  <span className="kchat-face size-[38px] flex-[0_0_38px] [&_.friend-avatar]:size-[38px] [&_img]:size-[38px] [&_svg]:size-[38px]">
                    {start && (
                      <FriendAvatar tone={m.avatar} accessory={m.accessory} look={m.look} />
                    )}
                  </span>
                )}
                <div
                  className={`kchat-col flex max-w-[78%] min-w-0 flex-col ${m.isMine ? "items-end" : ""}`}
                >
                  {!m.isMine && start && (
                    <strong className="kchat-name mt-0 mr-0 mb-1 ml-0.5 text-[13px] font-semibold text-[#4a4f58]">
                      {m.name}
                    </strong>
                  )}
                  <div
                    className={`kchat-line flex min-w-0 items-end gap-1.5 ${m.isMine ? "flex-row-reverse" : ""}`}
                  >
                    <button
                      type="button"
                      className={`kchat-bubble m-0 box-border max-w-full cursor-pointer appearance-none border-0 px-[13px] py-[9px] text-left font-[inherit] text-[15px] leading-normal whitespace-pre-wrap shadow-[0_1px_1px_rgb(30_20_40/6%)] [overflow-wrap:anywhere] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#b98ccc] ${
                        m.isMine
                          ? "bg-[var(--primary,#7b3694)] text-white"
                          : "bg-white text-[#1a1a1f]"
                      } ${
                        !start
                          ? "rounded-[18px]"
                          : m.isMine
                            ? "rounded-[18px_4px_18px_18px]"
                            : "rounded-[4px_18px_18px_18px]"
                      }`}
                      onClick={() => setPicked(m)}
                      aria-label={`${m.isMine ? "내" : m.name} 메시지: ${m.body}`}
                    >
                      {m.body}
                    </button>
                    {last && (
                      <time
                        className="flex-none pb-0.5 text-[11px] whitespace-nowrap text-[#8a8e96]"
                        dateTime={m.createdAt}
                      >
                        {clockTime(m.createdAt)}
                      </time>
                    )}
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
          className="kchat-jump sticky bottom-[84px] z-[3] inline-flex min-h-9 items-center gap-1 self-center rounded-full border-0 bg-[#2f2a36] px-3.5 py-2 text-[13px] font-semibold text-white shadow-[0_4px_12px_rgb(0_0_0/18%)] lg:bottom-[90px]"
          onClick={() => {
            end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
            setJump(false);
          }}
        >
          새 메시지
          <ArrowDown size={15} />
        </button>
      )}
      <form
        className="kchat-input sticky bottom-0 z-[4] -mx-4 flex items-end gap-2 border-t border-[#ecebef] bg-white px-3 pt-2.5 pb-[max(12px,var(--app-safe-bottom,0px))] lg:-mx-6 lg:rounded-b-[24px]"
        onSubmit={send}
      >
        <label className="sr-only" htmlFor="kchat-text">
          메시지
        </label>
        <textarea
          id="kchat-text"
          className="max-h-[120px] min-h-11 flex-1 resize-none rounded-[22px] border-0 bg-[#f3f1f7] px-4 py-[11px] font-[inherit] text-[15px] leading-[1.45] [font-weight:inherit] focus:outline-2 focus:outline-[#d6c2e2]"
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
          className="kchat-send grid size-11 flex-none place-items-center rounded-full border-0 bg-[var(--primary,#7b3694)] text-white disabled:bg-[#d9d4dc]"
          aria-label="보내기"
          disabled={busy || !draft.trim()}
        >
          <ArrowUp size={20} />
        </button>
      </form>
      {error && (
        <p className="form-error kchat-error my-2" role="alert">
          {error}
        </p>
      )}
      {picked && (
        <Modal
          title={picked.isMine ? "내 메시지" : `${picked.name}의 메시지`}
          onClose={() => setPicked(null)}
        >
          <p className="kchat-picked mt-0 mb-4 rounded-[14px] bg-[#f3f1f7] px-3.5 py-3 whitespace-pre-wrap [overflow-wrap:anywhere]">
            {picked.body}
          </p>
          <div className="kchat-actions flex flex-wrap gap-2 [&_.btn]:min-w-[120px] [&_.btn]:flex-1">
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
