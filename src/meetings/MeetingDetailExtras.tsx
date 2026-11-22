import { useEffect, useState, type FormEvent } from "react";
import { ArrowUp, CalendarCheck, ChevronRight, Flag, Trash2 } from "lucide-react";
import { askReport } from "../safety/Safety";
import { FriendAvatar } from "../characters/FriendAvatar";
import type { AvatarTone } from "../characters/characters";
import type { CharacterAccessory } from "../characters/persona";
import { communityApi } from "../api/community-api";
import type { PublicPlace } from "../map/places";
import { gatheringImage } from "./planning";
import type { CommunityEvent, CommunityUser } from "../api/community-types";
import { dateText } from "../lib/time";

// Who is coming: host first, up to six faces, the rest as "+N".
export function MeetingFaces({ event }: { event: CommunityEvent }) {
  const faces = event.faces || [];
  if (!faces.length) return null;
  return (
    <section className="detail-faces" aria-label="참여 중인 이웃">
      <h3>
        참여 중인 이웃 <b>{event.count}</b>/{event.capacity}
      </h3>
      <ul>
        {faces.map((f, i) => (
          <li key={i}>
            <FriendAvatar
              tone={f.avatar as AvatarTone}
              accessory={f.accessory as CharacterAccessory}
              look={f.look}
            />
            <span>{f.name}</span>
            {f.isHost && <em>주최</em>}
          </li>
        ))}
        {event.count > faces.length && (
          <li className="is-more">
            <span className="detail-more">+{event.count - faces.length}</span>
          </li>
        )}
      </ul>
    </section>
  );
}

// The meeting place on Kakao Map: its own page has booking, phone and opening hours when the place offers them.
export function PlaceActions({ place }: { place?: PublicPlace | null }) {
  const placePage =
    place && /^\d+$/.test(place.id) ? `https://place.map.kakao.com/${place.id}` : null;
  if (!placePage) return null;
  return (
    <a className="place-book" href={placePage} target="_blank" rel="noopener noreferrer">
      <CalendarCheck size={18} />
      <span>
        <strong>장소 정보·예약</strong>
        <small>카카오맵에서 예약·전화·영업시간 확인</small>
      </span>
      <ChevronRight size={18} />
    </a>
  );
}

type Question = {
  id: string;
  name: string;
  body: string;
  answer: string | null;
  createdAt: string;
  canDelete: boolean;
};
// Questions before joining, answered by the host in the open so the next person sees it too.
export function MeetingQuestions({
  event,
  user,
  onNeedLogin,
}: {
  event: CommunityEvent;
  user: CommunityUser | null;
  onNeedLogin: () => void;
}) {
  const [list, setList] = useState<Question[] | null>(null),
    [isHost, setIsHost] = useState(false),
    [draft, setDraft] = useState(""),
    [answers, setAnswers] = useState<Record<string, string>>({}),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const load = () =>
    communityApi<{ isHost: boolean; questions: Question[] }>("question.list", {
      gatheringId: event.id,
    })
      .then((r) => {
        setList(r.questions);
        setIsHost(r.isHost);
      })
      .catch(() => setList([]));
  useEffect(() => {
    void load();
  }, [event.id]); // eslint-disable-line react-hooks/exhaustive-deps
  async function run(op: string, data: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      await communityApi(op, data);
      await load();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "잠시 후 다시 시도해 주세요.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function ask(e: FormEvent) {
    e.preventDefault();
    if (!user) {
      onNeedLogin();
      return;
    }
    const body = draft.trim();
    if (body.length < 2) return;
    if (
      await run("question.ask", { gatheringId: event.id, body, name: user.lastPersona?.name || "" })
    )
      setDraft("");
  }
  if (event.isExample) return null;
  return (
    <section className="detail-questions" aria-label="궁금한 점">
      <h3>궁금한 점 {!!list?.length && <b>{list.length}</b>}</h3>
      {list === null ? (
        <p className="detail-muted">불러오는 중…</p>
      ) : !list.length ? (
        <p className="detail-muted">처음이라 망설여지면 먼저 물어봐요.</p>
      ) : (
        <ul>
          {list.map((q) => (
            <li key={q.id}>
              <p className="q-line">
                <strong>{q.name}</strong>
                {q.body}
                {q.canDelete ? (
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="질문 지우기"
                    disabled={busy}
                    onClick={() => void run("question.delete", { questionId: q.id })}
                  >
                    <Trash2 size={15} />
                  </button>
                ) : (
                  user && (
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label="질문 신고"
                      onClick={() =>
                        askReport({
                          kind: "question",
                          targetId: q.id,
                          name: `${q.name}: ${q.body.slice(0, 40)}`,
                        })
                      }
                    >
                      <Flag size={14} />
                    </button>
                  )
                )}
              </p>
              {q.answer ? (
                <p className="a-line">
                  <em>주최</em>
                  {q.answer}
                </p>
              ) : isHost ? (
                <form
                  className="a-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const body = (answers[q.id] || "").trim();
                    if (body) void run("question.answer", { questionId: q.id, body });
                  }}
                >
                  <input
                    aria-label="답하기"
                    maxLength={300}
                    placeholder="답하기"
                    value={answers[q.id] || ""}
                    onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                  />
                  <button
                    type="submit"
                    aria-label="답 보내기"
                    disabled={busy || !(answers[q.id] || "").trim()}
                  >
                    <ArrowUp size={18} />
                  </button>
                </form>
              ) : (
                <p className="a-wait">주최자가 곧 답해요</p>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {!isHost && (
        <form className="q-form" onSubmit={ask}>
          <input
            aria-label="질문 남기기"
            maxLength={200}
            placeholder={user ? "예: 처음인데 혼자 가도 돼요?" : "로그인하고 질문하기"}
            value={draft}
            // Login opens on a real tap or keypress; closing the login sheet refocuses this box.
            onClick={() => {
              if (!user) onNeedLogin();
            }}
            onKeyDown={(e) => {
              if (!user) {
                e.preventDefault();
                onNeedLogin();
              }
            }}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" aria-label="질문 보내기" disabled={busy || draft.trim().length < 2}>
            <ArrowUp size={18} />
          </button>
        </form>
      )}
    </section>
  );
}

// Keep going after a detail: two meetings like this one, or open your own.
export function SimilarMeetings({
  event,
  events,
  onOpen,
  onCreate,
}: {
  event: CommunityEvent;
  events: CommunityEvent[];
  onOpen: (e: CommunityEvent) => void;
  onCreate: () => void;
}) {
  const now = Date.now();
  const others = events.filter(
    (e) =>
      e.id !== event.id &&
      !e.order &&
      e.status !== "cancelled" &&
      Date.parse(e.endsAt) > now &&
      e.count < e.capacity,
  );
  const picks = [
    ...others.filter((e) => e.activity === event.activity),
    ...others.filter((e) => e.activity !== event.activity && e.date === event.date),
  ].slice(0, 2);
  return (
    <section className="detail-similar" aria-label="이런 모임도 있어요">
      {picks.length > 0 && (
        <>
          <h3>이런 모임도 있어요</h3>
          <ul>
            {picks.map((e) => (
              <li key={e.id}>
                <button type="button" onClick={() => onOpen(e)}>
                  <img src={gatheringImage(e)} alt="" />
                  <span>
                    <strong>{e.title}</strong>
                    <small>
                      {dateText(e.date)} {e.start} · {e.count}/{e.capacity}명
                    </small>
                  </span>
                  <ChevronRight size={18} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="detail-own">
        <span>딱 맞는 모임이 없나요?</span>
        <button type="button" className="text-link" onClick={onCreate}>
          내가 열기
          <ChevronRight size={16} />
        </button>
      </div>
    </section>
  );
}
