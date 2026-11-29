import { useEffect, useState } from "react";
import type { BoardPost, CommunityEvent } from "../api/community-types";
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

// A bunch of ten: rows of 4, 3, 2, 1 under a leaf. Grapes fill from the top as meetings happen;
// past ten, every grape is full and the count in the tile says the rest.
const bunch = [4, 3, 2, 1].flatMap((n, row) =>
  Array.from({ length: n }, (_, i) => ({ x: 32 - (n - 1) * 7.5 + i * 15, y: 22 + row * 13 })),
);
function GrapeBunch({ filled }: { filled: number }) {
  return (
    <svg className="bento-bunch" viewBox="0 0 64 72" aria-hidden="true">
      <path d="M32 15 C31 10 33 6 36 3" className="bunch-stem" />
      <path d="M34 9 C40 2 50 3 53 8 C47 12 40 13 34 9 Z" className="bunch-leaf" />
      {bunch.map((g, i) => (
        <circle
          key={i}
          cx={g.x}
          cy={g.y}
          r={7.4}
          className={i < filled ? "is-full" : "is-empty"}
          style={{ ["--i" as string]: i }}
        />
      ))}
    </svg>
  );
}

// Top of home: a 2x2 summary (one row on desktop). Each tile is a label, one line that matters,
// and a short note; tapping goes where the detail lives. Only real numbers, no big zeros.
export default function HomeBento({
  events,
  next,
  mine,
  question,
  signedIn,
  onOpen,
  onNext,
  onPropose,
  onQuestion,
  onMine,
}: {
  events: CommunityEvent[];
  next: CommunityEvent | null;
  mine: CommunityEvent[];
  question: BoardPost | null;
  signedIn: boolean;
  onOpen: (event: CommunityEvent) => void;
  onNext: () => void;
  onPropose: () => void;
  onQuestion: (id: string) => void;
  onMine: () => void;
}) {
  const now = useMinute();
  const clock = workClock(now);
  const program = featuredProgram(events, now);
  const deadline = program?.external ? programDeadline(program.external, now) : null;
  const going = program?.companions?.count || 0;
  const nextDays = next ? daysUntil(next.date, now) : null;
  const grapes = grapesOf(mine, now);
  const tiles = 2 + (program ? 1 : 0) + (question ? 1 : 0);
  return (
    <section
      className="home-bento"
      aria-label="오늘의 어울렁"
      style={{ ["--tiles" as string]: tiles }}
    >
      {program && (
        <button
          type="button"
          className="bento-tile bento-program"
          onClick={() => onOpen(program)}
          aria-label={`${program.title} 같이 갈 사람 보기`}
        >
          <span className="bento-hand">
            {program.external!.publisher}
            {deadline && <b>{deadline}</b>}
          </span>
          <strong>{program.title}</strong>
          <small>{going > 0 ? `같이 가요 ${going}명` : "같이 갈 첫 사람 되기"}</small>
        </button>
      )}
      {next ? (
        <button type="button" className="bento-tile bento-next" onClick={onNext}>
          <span className="bento-hand">내 다음 약속</span>
          <strong>
            {nextDays! <= 0 ? "오늘" : nextDays === 1 ? "내일" : `D-${nextDays}`} {next.start}
          </strong>
          <small>{next.title}</small>
        </button>
      ) : (
        <button type="button" className="bento-tile bento-open" onClick={onPropose}>
          <span className="bento-hand">{clock ? `퇴근까지 ${clock}` : "이번 주 약속"}</span>
          <strong>약속 열기 ＋</strong>
          <small>점심, 퇴근길, 주말 한 번</small>
        </button>
      )}
      {question && (
        <button
          type="button"
          className="bento-tile bento-question"
          onClick={() => onQuestion(question.id)}
        >
          <span className="bento-hand">이번 주 질문</span>
          <strong>{question.title.slice(weeklyQuestionPrefix.length).trim()}</strong>
          <small>
            {question.commentCount > 0 ? `답 ${question.commentCount}개` : "첫 답 남기기"}
          </small>
        </button>
      )}
      <button type="button" className="bento-tile bento-jar" onClick={onMine}>
        <span className="bento-hand">내 포도알</span>
        <strong>{grapes.length ? `${grapes.length}알` : "아직 빈 송이"}</strong>
        <GrapeBunch filled={grapes.length} />
        <small>{signedIn ? "다녀온 약속마다 한 알" : "만날 때마다 한 알씩"}</small>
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
