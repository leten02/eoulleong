import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import type { BoardPost, CommunityEvent } from "../api/community-types";
import type { HomeBanner } from "./home-banners";
import { whenShort } from "./HomeSections";
import { programDeadline } from "../meetings/official-programs";
import "./home-content-banner.css";

export default function HomeContentBanner({
  banners,
  onEvent,
  onPost,
}: {
  banners: HomeBanner[];
  onEvent: (event: CommunityEvent) => void;
  onPost: (id: BoardPost["id"]) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const ids = banners.map((banner) => banner.id).join(",");
  const count = banners.length;
  const current = Math.min(active, Math.max(0, count - 1));

  useEffect(() => {
    const update = () => setBlocked(document.hidden || !!document.querySelector("dialog[open]"));
    const observer = new MutationObserver(update);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    document.addEventListener("visibilitychange", update);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const reduce = () => {
      if (motion.matches) setPaused(true);
    };
    motion.addEventListener("change", reduce);
    update();
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      motion.removeEventListener("change", reduce);
    };
  }, []);
  useEffect(() => {
    setActive(0);
    track.current?.scrollTo({ left: 0, behavior: "instant" });
  }, [ids]);
  const currentIndex = useRef(current);
  currentIndex.current = current;
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const observer = new ResizeObserver(() =>
      el.scrollTo({ left: currentIndex.current * el.clientWidth, behavior: "instant" }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ids]);
  const rotating = count > 1 && !paused && !blocked && !hovered && !focused;
  useEffect(() => {
    if (!rotating) return;
    const timer = setTimeout(() => {
      const el = track.current;
      el?.scrollTo({
        left: ((current + 1) % count) * el.clientWidth,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    }, 6000);
    return () => clearTimeout(timer);
  }, [rotating, current, count]);

  function select(index: number) {
    setPaused(true);
    const el = track.current;
    el?.scrollTo({
      left: ((index + count) % count) * el.clientWidth,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }
  if (!count) return null;
  return (
    <section className="home-content-banner" aria-label="지금 볼 만한 옥천 콘텐츠">
      <div
        ref={track}
        className="home-content-track"
        role="region"
        aria-roledescription="캐러셀"
        aria-label={`옥천 콘텐츠 ${count}건`}
        tabIndex={0}
        onScroll={() => {
          const el = track.current;
          if (el) setActive(Math.round(el.scrollLeft / el.clientWidth));
        }}
        onPointerDown={() => setPaused(true)}
        onMouseEnter={() => {
          if (matchMedia("(hover: hover)").matches) setHovered(true);
        }}
        onMouseLeave={() => setHovered(false)}
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={(event) => setFocused(event.currentTarget.contains(event.relatedTarget))}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            track.current?.focus({ preventScroll: true });
            select(current + (event.key === "ArrowRight" ? 1 : -1));
          }
        }}
      >
        {banners.map((banner, index) => {
          const event = banner.event;
          const deadline = event && programDeadline(event.external!);
          const end = event?.external?.registrationEnd;
          return (
            <article
              key={banner.id}
              className={`home-content-slide is-${banner.theme}${banner.mobileImage ? " is-campaign" : ""}`}
              aria-roledescription="슬라이드"
              aria-label={`${index + 1} / ${count}`}
              aria-hidden={index !== current}
            >
              <div className="home-banner-copy">
                <p className="home-banner-kicker">
                  {event ? `${event.external!.publisher} 공식 모집` : "옥천 청년 생활"}
                  <span>
                    {event
                      ? deadline === "오늘 마감"
                        ? deadline
                        : end
                          ? `${Number(end.slice(5, 7))}.${Number(end.slice(8, 10))} 마감`
                          : "공식 안내 확인"
                      : "공간 안내"}
                  </span>
                </p>
                <h2>
                  {banner.title[0]}
                  <br />
                  {banner.title[1]}
                </h2>
                <p className="home-banner-topic">
                  {event
                    ? banner.theme === "ring"
                      ? "옥가락지 · 레진반지 만들기"
                      : "한 끼 밥상"
                    : "공유 주방부터 프로그램까지"}
                </p>
                <p className="home-banner-meta">
                  {event
                    ? `${whenShort(event.date)} ${event.start} · ${event.meetingPoint}`
                    : "옥천읍 중앙로 73"}
                </p>
                <button
                  type="button"
                  className="home-banner-action"
                  tabIndex={index === current ? 0 : -1}
                  onClick={() => (event ? onEvent(event) : onPost(banner.post!.id))}
                >
                  {event
                    ? banner.theme === "ring"
                      ? "클래스 살펴보기"
                      : "모집 내용 보기"
                    : "공간·프로그램 알아보기"}
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
              <div className="home-banner-visual">
                <picture>
                  {banner.mobileImage && (
                    <source media="(max-width: 700px)" srcSet={banner.mobileImage} />
                  )}
                  <img
                    src={banner.image}
                    alt={
                      event
                        ? banner.theme === "ring"
                          ? "옥빛 반지 배너용 연출 이미지"
                          : "함께 만드는 저녁 배너용 연출 이미지"
                        : "청년이랑 개소식 자료 사진"
                    }
                  />
                </picture>
                <span>{banner.credit}</span>
              </div>
            </article>
          );
        })}
      </div>
      {count > 1 && (
        <div className="home-banner-controls">
          <div className="home-banner-dots" aria-label="배너 선택">
            {banners.map((banner, index) => (
              <button
                key={banner.id}
                type="button"
                aria-label={`${index + 1}번 ${banner.event?.title || banner.post?.title} 보기`}
                aria-pressed={index === current}
                onClick={() => select(index)}
              />
            ))}
          </div>
          <div className="home-banner-pager">
            <button type="button" aria-label="이전 콘텐츠" onClick={() => select(current - 1)}>
              <ArrowLeft size={16} />
            </button>
            <span aria-live={paused ? "polite" : "off"}>
              <b>{current + 1}</b> / {count}
            </span>
            <button type="button" aria-label="다음 콘텐츠" onClick={() => select(current + 1)}>
              <ArrowRight size={16} />
            </button>
            <button
              type="button"
              aria-label={paused ? "배너 자동 넘김 시작하기" : "배너 자동 넘김 멈추기"}
              aria-pressed={paused}
              onClick={() => setPaused(!paused)}
            >
              {paused ? <Play size={15} /> : <Pause size={15} />}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
