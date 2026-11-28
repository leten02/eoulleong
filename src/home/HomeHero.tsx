import { ArrowRight } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import MascotMotion from "../characters/MascotMotion";
import type { CommunityEvent } from "../api/community-types";
import { dateText } from "../lib/time";

export default function HomeHero({
  next,
  onNext,
  onPropose,
}: {
  next: CommunityEvent | null;
  onNext: () => void;
  onPropose: () => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = stage.current,
      body = element?.closest<HTMLElement>(".app-body");
    if (!element || !body) return;
    const update = () => {
      const height = Math.ceil(
        element.getBoundingClientRect().bottom -
          body.getBoundingClientRect().top +
          body.scrollTop +
          12,
      );
      body.style.setProperty("--home-scene-height", `${height}px`);
    };
    const observer = new ResizeObserver(update);
    observer.observe(element);
    const welcome = element.closest(".home-welcome");
    if (welcome) observer.observe(welcome);
    const main = element.closest("main");
    if (main) observer.observe(main);
    window.addEventListener("resize", update);
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      body.style.removeProperty("--home-scene-height");
    };
  }, []);
  return (
    <>
      <section className="home-welcome" aria-labelledby="home-welcome-title">
        <div className="home-welcome-copy">
          <p className="home-kicker">옥천에서 일하는 우리들의 일상</p>
          <h1 id="home-welcome-title">
            오늘도,
            <br className="home-title-break" /> 같이 어울렁.
          </h1>
          <p>밥 한 끼든, 잠깐의 수다든.</p>
          <button type="button" className="home-welcome-propose" onClick={onPropose}>
            하고 싶은 일 남기기 ＋
          </button>
        </div>
        <div className="home-welcome-stage" ref={stage}>
          <span className="home-welcome-speech">오늘, 뭐 하고 갈까?</span>
          <div className="home-welcome-art" aria-hidden="true">
            <MascotMotion action="wait" />
          </div>
        </div>
      </section>
      {next && (
        <button type="button" className="home-resume" onClick={onNext}>
          <span>
            <small>
              내 다음 어울렁 ·{" "}
              {next.order?.scheduleTbd ? "날짜 조율 중" : `${dateText(next.date)} ${next.start}`}
            </small>
            <strong>{next.title}</strong>
          </span>
          <span>
            대기실 <ArrowRight size={17} />
          </span>
        </button>
      )}
    </>
  );
}
