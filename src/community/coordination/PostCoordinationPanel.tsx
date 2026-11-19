import GreetingRoom from "../greetings/GreetingRoom";
import { useState } from "react";
import { ArrowRight, Users, RefreshCw, Sparkles } from "lucide-react";
import Modal from "../../ui/Modal";
import type {
  BoardPost,
  CommunityUser,
  CommunityEvent,
  PostCoordination,
  CoordinationSlot,
} from "../../api/community-types";
import usePostCoordination from "./usePostCoordination";
import { communityApi } from "../../api/community-api";
import {
  AvailabilityForm,
  ConfirmCoordination,
  StartCoordination,
  ExtraTimeForm,
  timeLabel,
} from "./CoordinationForms";
import "./coordination.css";
type Props = {
  post: BoardPost;
  user: CommunityUser | null;
  enabled: boolean;
  greetingEnabled: boolean;
  mapsKey: string;
  onLogin: () => void;
  onMeeting: (event: CommunityEvent, joined: boolean) => void;
  onAttended: () => void;
};
export default function PostCoordinationPanel({
  post,
  user,
  enabled,
  greetingEnabled,
  mapsKey,
  onLogin,
  onMeeting,
  onAttended,
}: Props) {
  const { plan, loading, busy, error, load, mutate } = usePostCoordination(
    post.id,
    enabled && post.category !== "policy",
    user?.id,
  );
  const [start, setStart] = useState(false),
    [extra, setExtra] = useState(false),
    [confirm, setConfirm] = useState<{
      plan: PostCoordination;
      slot: CoordinationSlot;
    } | null>(null),
    [cancel, setCancel] = useState(false);
  const [availability, setAvailability] = useState(false);
  const [manage, setManage] = useState(false);
  const [greeting, setGreeting] = useState(false);
  const [attending, setAttending] = useState(false),
    [attendError, setAttendError] = useState("");
  // Voters confirm from the post itself; without a saved name the room asks for one.
  async function attendHere() {
    if (attending) return;
    if (!user?.lastPersona?.name) {
      setGreeting(true);
      return;
    }
    setAttending(true);
    setAttendError("");
    try {
      await communityApi("greeting.attend", {
        postId: post.id,
        persona: user.lastPersona,
      });
      await load();
      onAttended();
    } catch (e) {
      setAttendError(e instanceof Error ? e.message : "참석을 저장하지 못했어요.");
    } finally {
      setAttending(false);
    }
  }

  if (!enabled || post.category === "policy") return null;
  if (loading)
    return (
      <p className="coordination-note" role="status">
        함께할 약속을 확인하고 있어요…
      </p>
    );
  if (!plan)
    return (
      <section className="post-coordination">
        {error ? (
          <p role="alert">
            {error}
            <button className="text-link" onClick={() => void load()}>
              다시 확인
            </button>
          </p>
        ) : (
          post.canEdit && (
            <button
              className="btn outlined full"
              onClick={() => setStart(true)}
            >
              <Users size={18} />이 글로 사람 모아보기
              <ArrowRight size={17} />
            </button>
          )
        )}
        {start && (
          <Modal
            variant="guided"
            title="사람 모아보기"
            onClose={() => {
              if (!busy) setStart(false);
            }}
          >
            <StartCoordination
              post={post}
              busy={busy}
              error={error}
              onSubmit={async (data) => {
                const ok = await mutate("plan.start", data);
                if (ok) setStart(false);
                return ok;
              }}
            />
          </Modal>
        )}
      </section>
    );
  const canGreet =
    greetingEnabled && !!user && (plan.isHost || plan.mine.length > 0);
  const greetingRoom = canGreet && greeting && user && (
    <GreetingRoom
      key={plan.postId}
      plan={plan}
      user={user}
      refreshPlan={load}
      onClose={() => setGreeting(false)}
      onAttended={() => {
        void load();
        onAttended();
      }}
    />
  );
  if (plan.status === "cancelled")
    return (
      <>
        <section className="post-coordination">
          <p className="coordination-note">이 글의 시간 조율은 마무리됐어요.</p>
          {canGreet && (
            <button className="text-link" onClick={() => setGreeting(true)}>
              인사방 기록 보기
            </button>
          )}
        </section>
        {greetingRoom}
      </>
    );
  if (plan.meeting)
    return (
      <>
        <section className="post-coordination">
          <span className="coordination-status">함께 정한 약속</span>
          <h3>{plan.meeting.title}</h3>
          <p>
            {timeLabel(plan.meeting.startsAt)} · {plan.meeting.meetingPoint}
          </p>
          {plan.meeting.status === "cancelled" ? (
            <p role="status">취소된 약속이에요.</p>
          ) : canGreet &&
            !plan.isHost &&
            !plan.joined &&
            Date.parse(plan.meeting.endsAt) > Date.now() ? (
            <>
              <button
                className="btn primary full"
                disabled={attending}
                onClick={() => void attendHere()}
              >
                {attending ? "참석을 저장하고 있어요…" : "이 시간에 갈게요"}
                <ArrowRight size={17} />
              </button>
              <button className="text-link" onClick={() => setGreeting(true)}>
                인사방 열기
              </button>
              {attendError && (
                <p role="alert" className="form-error">
                  {attendError}
                </p>
              )}
            </>
          ) : (
            <button
              className="btn primary full"
              onClick={() =>
                canGreet
                  ? setGreeting(true)
                  : onMeeting(plan.meeting!, plan.joined)
              }
            >
              {canGreet
                ? "인사방 열기"
                : plan.joined
                  ? "대기실 열기"
                  : "약속 확인하고 참여하기"}
              <ArrowRight size={17} />
            </button>
          )}
          {canGreet && plan.meeting.status === "cancelled" && (
            <button className="text-link" onClick={() => setGreeting(true)}>
              인사방 기록 보기
            </button>
          )}
        </section>
        {greetingRoom}
      </>
    );
  const rec = plan.recommendation;
  return (
    <>
      <section className="post-coordination" aria-label="사람 모아보기">
        <header>
          <div>
            <span className="coordination-status">가능한 시간 모으는 중</span>
            <h3>{plan.title}</h3>
          </div>
          <button
            className="icon-btn"
            disabled={busy}
            aria-label="참여 의향 새로 확인"
            onClick={() => void load()}
          >
            <RefreshCw size={17} />
          </button>
        </header>
        <p className="coordination-note">
          최소 {plan.minimum}명 · 최대 {plan.capacity}명 · {plan.duration}분
        </p>
        <p className="coordination-count">
          <Users size={18} />
          참여 의향 {plan.responses}명
        </p>
        <div className="coordination-card-actions">
          <button
            className="btn primary full"
            onClick={() => {
              if (!user) onLogin();
              else if (canGreet) setGreeting(true);
              else setAvailability(true);
            }}
          >
            {canGreet ? "인사방 열기" : "가능한 시간 남기기"}
            <ArrowRight size={17} />
          </button>
          {canGreet && (
            <button className="text-link" onClick={() => setAvailability(true)}>
              가능한 시간 수정
            </button>
          )}
          {plan.isHost && (
            <button className="text-link" onClick={() => setManage(true)}>
              모임 관리
            </button>
          )}
        </div>
        {user && availability && (
          <Modal
            title="가능한 시간 남기기"
            onClose={() => !busy && setAvailability(false)}
          >
            <AvailabilityForm
              key={user.id + JSON.stringify(plan.mine)}
              plan={plan}
              busy={busy}
              error={error}
              onSubmit={async (data) => {
                const ok = await mutate("plan.vote", data);
                if (ok) setAvailability(false);
                return ok;
              }}
            />
          </Modal>
        )}
        {plan.isHost && manage && !extra && !confirm && !cancel && (
          <Modal title="모임 관리" onClose={() => !busy && setManage(false)}>
            <div className="coordination-manage-summary">
              <h3>{plan.title}</h3>
              <p>
                참여 의향 {plan.responses}명 · 최소 {plan.minimum}명
              </p>
              <ul>
                {plan.slots.map((slot) => (
                  <li key={slot.startsAt}>
                    {timeLabel(slot.startsAt)} · {slot.count}명
                  </li>
                ))}
              </ul>
            </div>
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            {rec && (
              <div className="coordination-candidates">
                <h4>
                  {rec.mode === "ai"
                    ? "AI가 정리한 후보"
                    : rec.mode === "waiting"
                      ? "가능한 시간을 더 모아볼까요?"
                      : "가능한 시간으로 정리한 후보"}
                </h4>
                {rec.mode === "rules" && (
                  <p className="coordination-note">
                    AI 연결을 확인하지 못해, 응답 수와 빠른 날짜를 기준으로
                    정리했어요.
                  </p>
                )}
                {rec.mode === "waiting" ? (
                  <p>
                    제안자가 참석할 수 있고 최소 {plan.minimum}명이 가능한
                    시간이 아직 없어요.
                  </p>
                ) : (
                  rec.candidates.map((s) => (
                    <div className="coordination-candidate" key={s.startsAt}>
                      <div>
                        <strong>{timeLabel(s.startsAt)}</strong>
                        <small>
                          {Date.parse(s.startsAt) ===
                          Date.parse(rec.startsAt || "")
                            ? "추천 · "
                            : ""}
                          가능한 사람 {s.count}명
                        </small>
                      </div>
                      {plan.isHost && (
                        <button
                          className={
                            Date.parse(s.startsAt) ===
                            Date.parse(rec.startsAt || "")
                              ? "btn primary"
                              : "btn outlined"
                          }
                          disabled={
                            busy || Date.parse(s.startsAt) <= Date.now()
                          }
                          onClick={() => setConfirm({ plan, slot: s })}
                        >
                          이 시간으로 확인
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
            {plan.isHost && (
              <div className="coordination-host-actions">
                <button
                  className={
                    rec && rec.mode !== "waiting"
                      ? "btn outlined full"
                      : "btn primary full"
                  }
                  disabled={busy}
                  onClick={() => void mutate("plan.recommend")}
                >
                  <Sparkles size={17} />
                  {busy
                    ? "조율하고 있어요…"
                    : rec
                      ? "후보 다시 조율하기"
                      : "AI로 후보 조율하기"}
                </button>
                <div className="coordination-secondary-actions">
                  {plan.slots.length < 5 && (
                    <button
                      className="text-link"
                      disabled={busy}
                      onClick={() => setExtra(true)}
                    >
                      후보 시간 더 제안하기
                    </button>
                  )}
                  <button
                    className="text-link"
                    disabled={busy}
                    onClick={() => setCancel(true)}
                  >
                    시간 조율 종료
                  </button>
                </div>
              </div>
            )}
          </Modal>
        )}
        {extra && (
          <Modal
            title="후보 시간 추가"
            onClose={() => {
              if (!busy) setExtra(false);
            }}
          >
            <ExtraTimeForm
              busy={busy}
              error={error}
              onSubmit={async (data) => {
                const ok = await mutate("plan.extend", data);
                if (ok) setExtra(false);
                return ok;
              }}
            />
          </Modal>
        )}
        {confirm && (
          <Modal
            variant="guided"
            title="모임 확정 전 확인"
            onClose={() => {
              if (!busy) setConfirm(null);
            }}
          >
            <ConfirmCoordination
              plan={confirm.plan}
              slot={confirm.slot}
              post={post}
              mapsKey={mapsKey}
              stale={confirm.plan.revision !== plan.revision}
              busy={busy}
              error={error}
              onSubmit={async (data) => {
                const ok = await mutate("plan.confirm", data);
                if (ok) setConfirm(null);
                return ok;
              }}
            />
          </Modal>
        )}
        {cancel && (
          <Modal
            title="시간 조율을 마칠까요?"
            onClose={() => {
              if (!busy) setCancel(false);
            }}
          >
            <p>받은 참여 의향으로 모임을 만들지 않고 종료해요.</p>
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            <div className="button-row">
              <button
                className="btn outlined"
                disabled={busy}
                onClick={() => setCancel(false)}
              >
                계속 모으기
              </button>
              <button
                className="btn primary"
                disabled={busy}
                onClick={async () => {
                  if (await mutate("plan.cancel")) setCancel(false);
                }}
              >
                조율 종료
              </button>
            </div>
          </Modal>
        )}
      </section>
      {greetingRoom}
    </>
  );
}
