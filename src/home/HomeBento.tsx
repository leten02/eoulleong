import { useEffect, useState } from "react";
import type { BoardPost, CommunityEvent } from "../api/community-types";
import { FriendAvatar } from "../characters/FriendAvatar";
import type { AvatarTone } from "../characters/characters";
import type { CharacterAccessory } from "../characters/persona";
import MeetingCoverImage from "../meetings/MeetingCoverImage";
import { dateText } from "../lib/time";
import { daysUntil } from "../lib/time";
import { programDeadline } from "../meetings/official-programs";
import { featuredProgram, grapesOf, weeklyQuestionPrefix, workClock } from "./home-feed";
import "./home-bento.css";

function useMinute() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

const grapeTones = ["grape", "apricot", "sage"] as const;

// Top of home: the one official program worth going to, then my next step. Only real numbers;
// a number that would read 0 is replaced by an invitation.
export default function HomeBento({
  events,
  next,
  onOpen,
  onNext,
  onPropose,
}: {
  events: CommunityEvent[];
  next: CommunityEvent | null;
  onOpen: (event: CommunityEvent) => void;
  onNext: () => void;
  onPropose: () => void;
}) {
  const now = useMinute();
  const clock = workClock(now);
  const workday = clock !== null;
  const program = featuredProgram(events, now);
  const deadline = program?.external ? programDeadline(program.external, now) : null;
  const going = program?.companions?.count || 0;
  const nextDays = next ? daysUntil(next.date, now) : null;
  const nextPlace = next?.meetingLocation?.name || next?.meetingPoint || "";
  return (
    <section className="home-bento" aria-label="오늘의 어울렁">
      {program && (
        <button
          type="button"
          className="bento-tile bento-program"
          onClick={() => onOpen(program)}
          aria-label={`${program.title} 같이 갈 사람 보기`}
        >
          <span className="bento-program-poster">
            <MeetingCoverImage event={program} />
          </span>
          <span className="bento-program-copy">
            <span className="bento-hand">
              {program.external!.publisher} 신청
              {deadline && <b>{deadline}</b>}
            </span>
            <strong>{program.title}</strong>
            <small>
              {dateText(program.date)} {program.start}
            </small>
            <span className="bento-program-go">
              <span className="bento-faces" aria-hidden="true">
                {(program.companions?.people || []).slice(0, 3).map((p, i) => (
                  <FriendAvatar key={i} tone={p.avatar} />
                ))}
                {going === 0 && <FriendAvatar tone="grape" accessory="wave" />}
              </span>
              {going > 0 ? `같이 가요 ${going}명` : "같이 갈 첫 사람 되기"}
            </span>
          </span>
        </button>
      )}
      {workday && (
        <div className="bento-tile bento-clock">
          <span className="bento-hand">퇴근까지</span>
          <strong>{clock}</strong>
        </div>
      )}
      {next ? (
        <button
          type="button"
          className={`bento-tile bento-next${workday ? "" : " bento-wide"}`}
          onClick={onNext}
        >
          <span className="bento-hand">
            내 다음 약속
            <b>{nextDays! <= 0 ? "오늘" : nextDays === 1 ? "내일" : `D-${nextDays}`}</b>
          </span>
          <strong>{next.title}</strong>
          <small>
            {dateText(next.date)} {next.start}
            {nextPlace && ` · ${nextPlace}`}
          </small>
          <span className="bento-next-go">
            <span className="bento-faces" aria-hidden="true">
              {(next.faces || []).slice(0, 4).map((f, i) => (
                <FriendAvatar
                  key={i}
                  tone={f.avatar as AvatarTone}
                  accessory={(f.accessory || "wave") as CharacterAccessory}
                  look={f.look}
                />
              ))}
            </span>
            <span className="bento-next-count">
              {next.count}/{next.capacity}명
            </span>
            <span className="bento-next-room">
              {next.unread ? `새 이야기 ${next.unread}` : "대기실 가기"} →
            </span>
          </span>
        </button>
      ) : (
        <button
          type="button"
          className={`bento-tile bento-open${workday ? "" : " bento-wide"}`}
          onClick={onPropose}
        >
          <span className="bento-hand">이번 주 첫 약속</span>
          <strong>열어 볼까요?</strong>
          <span className="bento-pill-button">약속 열기 ＋</span>
          <FriendAvatar tone="grape" accessory="wave" />
        </button>
      )}
    </section>
  );
}

/** Further down: this week's question and the grapes I've earned. */
export function HomeRhythm({
  mine,
  question,
  signedIn,
  onQuestion,
  onMine,
}: {
  mine: CommunityEvent[];
  question: BoardPost | null;
  signedIn: boolean;
  onQuestion: (id: string) => void;
  onMine: () => void;
}) {
  const now = useMinute();
  const grapes = grapesOf(mine, now);
  return (
    <section className="home-bento home-rhythm" aria-label="이번 주 어울렁">
      {question && (
        <button
          type="button"
          className="bento-tile bento-question"
          onClick={() => onQuestion(question.id)}
        >
          <span className="bento-hand">포동이의 이번 주 질문</span>
          <strong>{question.title.slice(weeklyQuestionPrefix.length).trim()}</strong>
          <small>
            {question.commentCount > 0 ? `답 ${question.commentCount}개` : "첫 답을 남겨 주세요"}
          </small>
        </button>
      )}
      <button
        type="button"
        className={`bento-tile bento-jar${question ? "" : " bento-wide"}`}
        onClick={onMine}
      >
        <span className="bento-hand">내 포도알</span>
        <span className="bento-grapes" aria-hidden="true">
          {Array.from({ length: Math.max(grapes.length, 7) }, (_, i) => (
            <i
              key={i}
              className={i < grapes.length ? `is-${grapeTones[i % 3]}` : "is-empty"}
              style={{ ["--i" as string]: i }}
            />
          ))}
        </span>
        <small>
          {grapes.length
            ? `다녀온 약속 ${grapes.length}번`
            : signedIn
              ? "첫 약속에서 첫 알이 열려요"
              : "만날 때마다 한 알씩 열려요"}
        </small>
      </button>
    </section>
  );
}

const prompts = [
  { tag: "점심", ask: "점심 같이 먹을래요?", note: "평일 12시, 회사 근처에서" },
  { tag: "퇴근 직후", ask: "퇴근하고 30분만 걸을까요?", note: "18시 반, 가볍게 한 바퀴" },
  { tag: "주말", ask: "주말에 옥천에 남아 있어요?", note: "커피 한 잔이나 보드게임" },
];

/** 포동이's swipeable prompt cards. Each one opens the propose form. */
export function HomePrompts({ onPropose }: { onPropose: () => void }) {
  return (
    <section className="home-prompts" aria-labelledby="home-prompts-title">
      <h2 id="home-prompts-title">포동이가 물어봐요</h2>
      <div className="home-prompt-row">
        {prompts.map((p) => (
          <article key={p.tag} className="home-prompt">
            <span>{p.tag}</span>
            <strong>{p.ask}</strong>
            <small>{p.note}</small>
            <button type="button" onClick={onPropose}>
              약속 열기
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
