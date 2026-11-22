import { useEffect, useRef, useState } from "react";
import { Send, Sparkles } from "lucide-react";
import Modal from "../../ui/Modal";
import { communityApi, CommunityError } from "../../api/community-api";
import type { CommunityUser, PostCoordination } from "../../api/community-types";
import { emptyPersona } from "../../characters/persona";
import { timeLabel } from "../coordination/CoordinationForms";
import "./greetings.css";

type Message = {
  id: string;
  name: string;
  body: string;
  kind: "member" | "opening" | "podongi";
  mine: boolean;
};
type Room = {
  messages: Message[];
  before: string | null;
  canSend: boolean;
  status: PostCoordination["status"];
  joined: boolean;
  myName: string | null;
};

export default function GreetingRoom({
  plan,
  user,
  onClose,
  onAttended,
  refreshPlan,
}: {
  plan: PostCoordination;
  user: CommunityUser;
  onClose: () => void;
  onAttended: () => void;
  refreshPlan: () => Promise<void>;
}) {
  const [room, setRoom] = useState<Room | null>(null);
  const [older, setOlder] = useState<Message[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>();
  const [name, setName] = useState(user.lastPersona?.name ?? "");
  const [body, setBody] = useState("");
  // My message (and Podongi's typing dots) shown while the send is in flight.
  const [pending, setPending] = useState<{ body: string; calling: boolean } | null>(null);
  const [calling, setCalling] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ticket = useRef<{ id: string; payload: string }>();
  const firstScroll = useRef(false);
  const roomVersion = useRef(0);
  const tail = useRef<HTMLLIElement>(null);
  const pendingTail = useRef<HTMLLIElement>(null);
  const postId = plan.postId;
  const meeting = plan.meeting;

  useEffect(() => {
    const control = new AbortController();
    let loading = false;
    let entered = false;
    async function load() {
      if (loading) return;
      const version = roomVersion.current;
      loading = true;
      try {
        const result = await communityApi<Room>(
          entered ? "greeting.read" : "greeting.enter",
          { postId },
          control.signal,
        );
        if (!control.signal.aborted && version === roomVersion.current) {
          entered = true;
          setRoom(result);
          if (result.myName)
            setName((current) => current || result.myName || "");
          setError((previous) =>
            previous === "인사방을 불러오지 못했어요." ? "" : previous,
          );
        }
      } catch (e) {
        if (control.signal.aborted || version !== roomVersion.current) return;
        if (
          e instanceof CommunityError &&
          (e.status === 403 || e.status === 401)
        ) {
          setRoom(null);
          setOlder([]);
          setCursor(undefined);
          setError(e.message);
        } else
          setError((previous) => previous || "인사방을 불러오지 못했어요.");
      } finally {
        loading = false;
      }
    }
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 4000);
    return () => {
      clearInterval(timer);
      control.abort();
    };
  }, [postId]);

  useEffect(() => {
    if (room && room.status !== plan.status) void refreshPlan();
  }, [room, plan.status, refreshPlan]);

  useEffect(() => {
    if (!firstScroll.current && room?.messages.length) {
      tail.current?.scrollIntoView({ block: "nearest" });
      firstScroll.current = true;
    }
  }, [room]);

  async function attend() {
    if (busy || !name.trim()) return;
    setBusy(true);
    setError("");
    try {
      await communityApi("greeting.attend", {
        postId,
        persona: { ...(user.lastPersona ?? emptyPersona()), name },
      });
      roomVersion.current++;
      setRoom(
        (current) => current && { ...current, joined: true, canSend: true },
      );
      onAttended();
    } catch (e) {
      setError(e instanceof Error ? e.message : "참석을 저장하지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  async function more() {
    if (busy) return;
    const before = cursor === undefined ? room?.before : cursor;
    if (!before) return;
    setBusy(true);
    setError("");
    try {
      const page = await communityApi<Room>("greeting.read", {
        postId,
        before,
      });
      setOlder((previous) => [...page.messages, ...previous]);
      setCursor(page.before);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "이전 대화를 불러오지 못했어요.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    if (!room?.canSend || busy || !body.trim() || !name.trim()) return;
    setBusy(true);
    setError("");
    const payload = JSON.stringify([body.trim(), name.trim(), calling]);
    if (ticket.current?.payload !== payload)
      ticket.current = { id: crypto.randomUUID(), payload };
    const sent = body.trim();
    setPending({ body: sent, calling });
    setBody("");
    requestAnimationFrame(() =>
      pendingTail.current?.scrollIntoView({ block: "nearest" }),
    );
    try {
      const response = await communityApi<{ ok: boolean }>(
        calling ? "greeting.ask" : "greeting.send",
        {
          postId,
          body: sent,
          name,
          clientId: ticket.current.id,
        },
      );
      if (!response.ok) {
        setBody(sent);
        setError(
          "포동이가 답변을 준비하고 있어요. 잠시 후 다시 확인해 주세요.",
        );
        return;
      }
      setCalling(false);
      ticket.current = undefined;
      setRoom(await communityApi<Room>("greeting.read", { postId }));
      requestAnimationFrame(() =>
        tail.current?.scrollIntoView({ block: "nearest" }),
      );
    } catch (e) {
      setBody(sent);
      setError(e instanceof Error ? e.message : "메시지를 보내지 못했어요.");
    } finally {
      setPending(null);
      setBusy(false);
    }
  }

  const messages = [
    ...new Map(
      [...older, ...(room?.messages ?? [])].map((message) => [
        message.id,
        message,
      ]),
    ).values(),
  ];
  return (
    <Modal variant="guided" title="인사방" onClose={onClose}>
      <section className="guided-flow">
        <div className="guided-body">
          <section className="greeting-summary">
            <strong>{plan.title}</strong>
            <p>
              {meeting
                ? timeLabel(meeting.startsAt) + " · " + meeting.meetingPoint
                : room?.status === "confirmed"
                  ? "약속이 확정됐어요. 시간과 장소를 불러오고 있어요."
                  : room?.canSend === false
                    ? "인사방 기록이에요."
                    : "약속 확정 전에 가볍게 인사해요."}
            </p>
            {meeting && <p>{meeting.cost}</p>}
            {room?.joined && meeting?.status === "open" && (
              <p role="status" className="greeting-attendance">
                참석 확정
              </p>
            )}
          </section>
          {(cursor === undefined ? room?.before : cursor) && (
            <button
              className="text-link"
              disabled={busy}
              onClick={() => void more()}
            >
              이전 대화 보기
            </button>
          )}
          {!room && !error && <p role="status">대화를 불러오고 있어요.</p>}
          <ol className="greeting-log" aria-label="인사방 대화">
            {messages.map((message) => (
              <li
                key={message.id}
                ref={message.id === messages.at(-1)?.id ? tail : null}
                className={
                  message.mine
                    ? "is-mine"
                    : message.kind !== "member"
                      ? "is-podongi"
                      : undefined
                }
              >
                <strong>
                  {message.kind === "member"
                    ? message.name
                    : message.kind === "opening"
                      ? "포동이 · 첫 질문"
                      : "포동이"}
                </strong>
                <p>{message.body}</p>
              </li>
            ))}
            {pending && (
              <li className="is-mine is-pending" ref={pendingTail}>
                <strong>{name}</strong>
                <p>{pending.body}</p>
              </li>
            )}
            {pending?.calling && (
              <li className="is-podongi is-typing">
                <strong>포동이</strong>
                <p aria-label="포동이가 답하는 중">
                  <span />
                  <span />
                  <span />
                </p>
              </li>
            )}
          </ol>
        </div>
        <footer className="guided-actions">
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          {room &&
          meeting?.status === "open" &&
          !room.joined &&
          Date.parse(meeting.endsAt) > Date.now() ? (
            <form
              className="greeting-form"
              onSubmit={(e) => {
                e.preventDefault();
                void attend();
              }}
            >
              {!user.lastPersona?.name && (
                <input
                  required
                  aria-label="약속에서 쓸 별명"
                  placeholder="내 별명"
                  maxLength={12}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              )}
              <button
                className="btn primary full"
                disabled={busy || !name.trim()}
              >
                {busy ? "참석 저장 중…" : "이 시간에 갈게요"}
              </button>
            </form>
          ) : room?.canSend ? (
            <form
              className="greeting-form"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              {!user.lastPersona?.name && (
                <input
                  required
                  aria-label="인사방 별명"
                  placeholder="내 별명"
                  maxLength={12}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              )}
              <button
                type="button"
                className="text-link greeting-call"
                aria-pressed={calling}
                disabled={busy}
                onClick={() => setCalling(!calling)}
              >
                <Sparkles size={16} />
                {calling ? "포동이 호출 취소" : "포동이 부르기"}
              </button>
              {calling && (
                <small>
                  아래 메시지를 포동이에게 보내요. 개인 정보는 적지 마세요.
                </small>
              )}
              <div className="greeting-composer">
                <input
                  aria-label={calling ? "포동이에게 할 말" : "인사 메시지"}
                  maxLength={400}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={
                    calling ? "포동이에게 할 말" : "가볍게 인사해 보세요"
                  }
                />
                <button
                  className="btn primary"
                  aria-label="보내기"
                  disabled={busy || !body.trim() || !name.trim()}
                >
                  <Send size={17} />
                </button>
              </div>
            </form>
          ) : (
            room && <p>인사방 대화가 마무리됐어요.</p>
          )}
        </footer>
      </section>
    </Modal>
  );
}
