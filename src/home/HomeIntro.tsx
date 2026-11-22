import { useEffect, useState } from "react";
import { ArrowRight, Car, MessageCircle, Utensils } from "lucide-react";
import BrandWordmark from "../app/BrandWordmark";
import Modal from "../ui/Modal";
import MascotMotion, { type MascotAction } from "../characters/MascotMotion";
import { FriendAvatar } from "../characters/FriendAvatar";
import type { ParticipationPersona } from "../characters/persona";
import "./splash.css";

// Podongi introduces Eoulleong's features to first-time visitors, one scene at a time.
type Focus = "hello" | "meal" | "chat" | "ride" | "cheer";
// speech is Podongi's line continuing from the previous step; reply is the visitor's answer that moves to the next step.
export const introSteps: readonly {
  focus: Focus;
  action: MascotAction;
  title: string;
  speech: string;
  detail: string;
  reply: string;
}[] = [
  {
    focus: "hello",
    action: "wave",
    title: "혼자 필요한 만큼,\n함께 어울렁.",
    speech: "안녕! 나는 포동이야",
    detail:
      "퇴근한 옥천 청년들이 슬쩍 들르는 곳이에요. 포동이가 여기서 같이 할 수 있는 걸 보여줄게요!",
    reply: "뭘 할 수 있어?",
  },
  {
    focus: "meal",
    action: "meal",
    title: "혼자 시키긴 많을 땐\n함께 주문",
    speech: "먼저, 반씩 나눠 먹자!",
    detail: "필요한 만큼만 신청하고, 사람이 모이면 함께 받아요.",
    reply: "오, 또 있어?",
  },
  {
    focus: "chat",
    action: "write",
    title: "하고 싶은 걸 올리면\n사람이 모여요",
    speech: "하고 싶은 게 생기면 말해줘",
    detail: "커뮤니티에 글을 쓰고 사람 모아보기를 누르면, 시간과 인원은 포동이가 맞춰볼게요.",
    reply: "그럼 끝나고는?",
  },
  {
    focus: "ride",
    action: "home",
    title: "끝나면\n같이 집에 가요",
    speech: "다 놀았으면, 같이 가자!",
    detail: "늦은 저녁에도 같은 동네로 돌아가는 이웃과 귀가 시간을 맞춰요.",
    reply: "좋다, 해볼래!",
  },
  {
    focus: "cheer",
    action: "cheer",
    title: "그럼,\n같이 어울렁!",
    speech: "야호, 반가워!",
    detail: "우선 지금 모이고 있는 함께 주문부터 둘러봐요.",
    reply: "함께 주문 둘러보기",
  },
];
const lastStep = introSteps.length - 1;

export default function HomeIntro({
  manual = false,
}: {
  persona?: ParticipationPersona;
  manual?: boolean;
}) {
  const [open, setOpen] = useState(false),
    [logo, setLogo] = useState(true),
    [step, setStep] = useState(0);
  useEffect(() => {
    if (manual) return;
    // Never cover authentication returns, drafts or an already-open form.
    try {
      if (
        localStorage.getItem("eoulleong-intro-seen") ||
        sessionStorage.getItem("eoulleong-auth-resume") ||
        sessionStorage.getItem("eoulleong-live-login-intent") ||
        location.search
      )
        return;
    } catch {
      return;
    }
    const timer = setTimeout(() => {
      if (!document.querySelector("dialog[open]")) setOpen(true);
    }, 250);
    return () => clearTimeout(timer);
  }, [manual]);
  useEffect(() => {
    if (!open) return;
    setStep(0);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLogo(false);
      return;
    }
    setLogo(true);
    const timer = setTimeout(() => setLogo(false), 900);
    return () => clearTimeout(timer);
  }, [open]);
  function closeIntro() {
    try {
      localStorage.setItem("eoulleong-intro-seen", "1");
    } catch {}
    setOpen(false);
  }
  function seeGathering() {
    closeIntro();
    if (location.hash && location.hash !== "#today") location.hash = "today";
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        document
          .querySelector(".home-mascot-hero, .live-feed-heading, .hub-feature")
          ?.scrollIntoView({
            block: "start",
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
          });
        document
          .querySelector<HTMLButtonElement>(
            ".home-hero-actions .btn, .live-feed-heading .btn, .hub-feature>.btn",
          )
          ?.focus({ preventScroll: true });
      }),
    );
  }
  function next() {
    if (logo) {
      setLogo(false);
      return;
    }
    if (step < lastStep) setStep(step + 1);
    else seeGathering();
  }
  const current = introSteps[step],
    last = step === lastStep;
  return (
    <>
      {manual && (
        <button className="text-link splash-reopen" onClick={() => setOpen(true)}>
          포동이와 어울렁 소개
          <ArrowRight size={16} />
        </button>
      )}
      {open && (
        <Modal title={current.title} variant="intro" onClose={closeIntro}>
          <div
            className={`splash-content ${logo ? "splash-logo" : `splash-tour focus-${current.focus}`}`}
          >
            <div className="splash-brand" aria-hidden="true">
              <img src="/brand-mark.svg" alt="" />
              <BrandWordmark />
            </div>
            <div className="splash-stage" aria-hidden="true" onClick={next}>
              <span className="splash-sticker sticker-meal">
                <Utensils size={25} />
              </span>
              <span className="splash-sticker sticker-chat">
                <MessageCircle size={25} />
              </span>
              <span className="splash-sticker sticker-ride">
                <Car size={26} />
              </span>
              <span className="splash-friend splash-friend-left">
                <FriendAvatar tone="apricot" accessory="meal" />
              </span>
              <span className="splash-friend splash-friend-right">
                <FriendAvatar tone="sage" accessory="walk" />
              </span>
              <div className="splash-hero" key={`hero-${step}`}>
                <MascotMotion action={current.action} />
              </div>
              <span className="splash-speech" key={`speech-${step}`}>
                {current.speech}
              </span>
              <div className="splash-ground" />
            </div>
            <p className="splash-detail" aria-live="polite">
              {logo ? "" : current.detail}
            </p>
            <div className="splash-controls">
              <ol className="splash-dots" aria-label={`소개 ${step + 1}/${introSteps.length}`}>
                {introSteps.map((s, i) => (
                  <li
                    key={s.focus}
                    className={i === step ? "is-current" : i < step ? "is-done" : undefined}
                  />
                ))}
              </ol>
              <button
                type="button"
                className="text-link splash-skip"
                onClick={closeIntro}
                hidden={last}
                aria-hidden={last || undefined}
              >
                건너뛰기
              </button>
            </div>
            <button className="btn full splash-start" onClick={last ? seeGathering : next}>
              {current.reply}
              <ArrowRight size={18} />
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
