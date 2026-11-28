import { useLayoutEffect, useRef } from "react";
import MascotMotion from "../characters/MascotMotion";
import type { CommunityEvent } from "../api/community-types";
import HomeNextMeeting from "./HomeNextMeeting";

export default function HomeHero({
  next,
  onNext,
}: {
  next: CommunityEvent | null;
  onNext: () => void;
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
          <p className="home-kicker">옥천에서 일하는 청년의 퇴근길</p>
          <h1 id="home-welcome-title">
            오늘도,
            <br className="home-title-break" /> 같이 어울렁.
          </h1>
          <p>모임마다 다른 별명으로, 직장은 공개하지 않아요.</p>
        </div>
        <div className="home-welcome-stage" ref={stage}>
          <span className="home-welcome-speech">오늘, 뭐 하고 갈까?</span>
          <div className="home-welcome-art" aria-hidden="true">
            <MascotMotion action="wait" />
          </div>
        </div>
      </section>
      {next && <HomeNextMeeting event={next} onOpen={onNext} />}
    </>
  );
}
