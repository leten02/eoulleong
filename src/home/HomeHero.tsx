import { orderLabels, orderState } from "../orders/shared-orders";
import { ArrowRight, Plus } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import MascotMotion from "../characters/MascotMotion";
import { FriendAvatar } from "../characters/FriendAvatar";
import { GrapeArt, BasketArt } from "../ui/Illustrations";
import { dateText } from "../meetings/planning";
import type { CommunityEvent, ParticipationRecord } from "../api/community-types";
import "./home-hero.css";
export default function HomeHero({
  ready,
  count,
  next,
  record,
  onCreate,
  onMeet,
  onNext,
}: {
  ready: boolean;
  count: number;
  next: CommunityEvent | null;
  record?: ParticipationRecord;
  onCreate: () => void;
  onMeet: () => void;
  onNext: () => void;
}) {
  const resting = ready && !next && !count;
  const stage = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = stage.current,
      body = element?.closest<HTMLElement>(".app-body"),
      overview = element?.closest<HTMLElement>(".home-overview");
    if (!element || !body || !overview) return;
    // Anchor the horizon to the character's feet, including wrapped mobile tools.
    const update = () => {
      const height = Math.ceil(
        overview.getBoundingClientRect().top -
          body.getBoundingClientRect().top +
          body.scrollTop +
          element.offsetTop +
          element.offsetHeight +
          18,
      );
      body.style.setProperty("--home-scene-height", `${height}px`);
    };
    const observer = new ResizeObserver(update);
    observer.observe(element);
    observer.observe(overview);
    const tools = body.querySelector(".home-tools");
    if (tools) observer.observe(tools);
    window.addEventListener("resize", update);
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      body.style.removeProperty("--home-scene-height");
    };
  }, []);
  return (
    <section
      className={`home-mascot-hero${resting ? " is-resting" : ""}`}
      aria-labelledby="home-welcome-title"
    >
      <div className="home-mascot-stage" ref={stage}>
        <span className="home-mascot-speech">
          {resting
            ? "심심해…"
            : next
              ? next.order?.confirmedAt
                ? "곧 만나요!"
                : next.order
                  ? "같이 모으는 중!"
                  : "곧 만나요!"
              : "오늘 뭐 할까?"}
        </span>
        <div className="home-mascot-art" aria-hidden="true">
          {next ? (
            <FriendAvatar tone={record?.avatar || "grape"} />
          ) : (
            <MascotMotion action={resting ? "rest" : "wait"} />
          )}
        </div>
      </div>
      <div className="home-mascot-copy">
        {(next || resting || !ready) && (
          <span className="home-hero-eyebrow">
            {next
              ? next.order
                ? orderLabels[orderState(next.order)]
                : "내 다음 어울렁"
              : resting
                ? "옥천 청년 동네 모임"
                : "오늘의 어울렁"}
          </span>
        )}
        <h1 id="home-welcome-title" className={!next && !resting ? "home-one-line" : undefined}>
          {next
            ? next.order
              ? "함께 주문이 기다려요"
              : "다음 어울렁이 기다려요"
            : resting
              ? "첫 모임을 열어 봐요"
              : "같이 어울렁 하는 날"}
        </h1>
        {next ? (
          <>
            <p className="home-next-title">{next.title}</p>
            <p className="home-next-date">
              {next.order?.scheduleTbd ? "날짜 미정" : `${dateText(next.date)} · ${next.start}`}
            </p>
          </>
        ) : resting ? (
          <p>밥 한 끼, 보드게임, 산책. 하고 싶은 걸 말하면 포동이가 모임으로 만들어 줘요.</p>
        ) : !ready ? (
          <p>함께할 모임을 불러오고 있어요.</p>
        ) : null}
        {next && (
          <div className="home-hero-actions">
            <button type="button" className="btn primary" disabled={!ready} onClick={onNext}>
              대기실로 가기
              <ArrowRight size={18} />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
