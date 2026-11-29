import { useEffect, useState } from "react";
import type { BoardPost, CommunityEvent } from "../api/community-types";
import { FriendAvatar } from "../characters/FriendAvatar";
import MeetingCoverImage from "../meetings/MeetingCoverImage";
import { dateText } from "../lib/time";
import { daysUntil, featuredProgram, grapesOf, weeklyQuestionPrefix, workClock } from "./home-feed";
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

// Home at a glance: only real numbers (time, deadlines, people going, meetings attended).
export default function HomeBento({
  events,
  mine,
  next,
  question,
  signedIn,
  onOpen,
  onQuestion,
  onNext,
  onPropose,
  onMine,
}: {
  events: CommunityEvent[];
  mine: CommunityEvent[];
  next: CommunityEvent | null;
  question: BoardPost | null;
  signedIn: boolean;
  onOpen: (event: CommunityEvent) => void;
  onQuestion: (id: string) => void;
  onNext: () => void;
  onPropose: () => void;
  onMine: () => void;
}) {
  const now = useMinute();
  const clock = workClock(events, now);
  const program = featuredProgram(events);
  const deadline = program?.external?.registrationEnd
    ? daysUntil(program.external.registrationEnd, now)
    : null;
  const going = program?.companions?.count || 0;
  const grapes = grapesOf(mine, now);
  const nextDays = next ? daysUntil(next.date, now) : null;
  return (
    <section className="home-bento" aria-label="오늘의 어울렁">
      <div className={`bento-tile bento-stat${program ? "" : " bento-wide"}`}>
        <span>{clock.label}</span>
        <strong>{clock.value}</strong>
      </div>
      {program && (
        <button type="button" className="bento-tile bento-stat" onClick={() => onOpen(program)}>
          <span>{program.external!.publisher} 신청</span>
          <strong>
            {deadline == null || deadline < 0
              ? "마감"
              : deadline === 0
                ? "오늘 마감"
                : `D-${deadline}`}
          </strong>
        </button>
      )}
      {program && (
        <button
          type="button"
          className="bento-tile bento-go"
          onClick={() => onOpen(program)}
          aria-label={`${program.title} 같이 갈 사람 보기`}
        >
          <span className="bento-faces" aria-hidden="true">
            {(program.companions?.people || []).slice(0, 3).map((p, i) => (
              <FriendAvatar key={i} tone={p.avatar} />
            ))}
            {going === 0 && <FriendAvatar tone="grape" accessory="wave" />}
          </span>
          <strong>{going > 0 ? `같이 가요 ${going}명` : "첫 번째로 같이 가요"}</strong>
          <small>{program.title}</small>
        </button>
      )}
      {program && (
        <button
          type="button"
          className="bento-tile bento-poster"
          onClick={() => onOpen(program)}
          aria-label={`${program.title} 포스터 보기`}
        >
          <MeetingCoverImage event={program} />
          <span className="bento-pill">
            {dateText(program.date)} {program.start}
          </span>
        </button>
      )}
      {question && (
        <button
          type="button"
          className="bento-tile bento-question"
          onClick={() => onQuestion(question.id)}
        >
          <span className="bento-who">
            <FriendAvatar tone="grape" accessory="wave" />
            포동이
          </span>
          <strong>{question.title.slice(weeklyQuestionPrefix.length).trim()}</strong>
          <small>
            {question.commentCount > 0 ? `답 ${question.commentCount}개` : "첫 답을 남겨 주세요"}
          </small>
        </button>
      )}
      {next ? (
        <button
          type="button"
          className={`bento-tile bento-next${question ? "" : " bento-wide"}`}
          onClick={onNext}
        >
          <span>내 다음 약속</span>
          <strong>{nextDays === 0 ? "오늘" : nextDays === 1 ? "내일" : `D-${nextDays}`}</strong>
          <small>{next.title}</small>
        </button>
      ) : (
        <button
          type="button"
          className={`bento-tile bento-open${question ? "" : " bento-wide"}`}
          onClick={onPropose}
        >
          <span>찾는 약속이 없다면</span>
          <strong>약속 열기 ＋</strong>
          <small>점심 한 끼부터</small>
        </button>
      )}
      <button type="button" className="bento-tile bento-jar" onClick={onMine}>
        <span className="bento-jar-copy">
          <span>내 포도알</span>
          <strong>{grapes.length}</strong>
          <small>
            {!signedIn
              ? "만날 때마다 한 알씩 열려요"
              : grapes.length
                ? "다녀온 약속만큼 열렸어요"
                : "첫 약속에서 첫 알이 열려요"}
          </small>
        </span>
        <span className="bento-grapes" aria-hidden="true">
          {Array.from({ length: Math.max(grapes.length, 7) }, (_, i) => (
            <i
              key={i}
              className={i < grapes.length ? `is-${grapeTones[i % 3]}` : "is-empty"}
              style={{ ["--i" as string]: i }}
            />
          ))}
        </span>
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
