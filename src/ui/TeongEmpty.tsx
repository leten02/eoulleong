import type { ReactNode } from "react";

// Empty states: a big handwritten word ("텅", "조용"…) with 포동이 lying against it, one short line, one action.
// Styled with Tailwind; the plain class names (teong, teong-word …) stay as hooks for tests.
export default function TeongEmpty({
  word = "텅",
  line,
  action,
  onAction,
  primary = false,
  prop,
  compact = false,
}: {
  word?: string;
  line: string;
  action?: string;
  onAction?: () => void;
  primary?: boolean;
  prop?: ReactNode;
  compact?: boolean;
}) {
  return (
    <section
      className={`teong flex flex-col items-center text-center ${
        compact ? "is-compact gap-2.5 px-3 pt-5 pb-4" : "gap-3.5 px-4 pt-10 pb-8"
      }`}
    >
      <div
        className={`teong-stage relative mb-1 ${compact ? "h-[126px] w-[170px]" : "h-[186px] w-60"}`}
        aria-hidden="true"
      >
        <span
          className={`teong-word absolute top-0 left-1/2 font-hand leading-none font-normal tracking-[-0.04em] whitespace-nowrap text-[#2f2a36] [text-shadow:3px_4px_0_rgb(47_42_54/12%)] [transform:translateX(-50%)_rotate(-4deg)] ${
            compact ? "text-[100px]" : "text-[150px]"
          }`}
        >
          {word}
        </span>
        <img
          className={`teong-podongi absolute -bottom-1.5 h-auto [filter:drop-shadow(0_6px_6px_rgb(60_30_80/14%))] ${
            compact ? "-right-3.5 w-[78px]" : "-right-[22px] w-28"
          }`}
          src="/characters/eoulleong-resting.png"
          alt=""
        />
        {prop && (
          <span className="teong-prop absolute bottom-1 left-1 grid place-items-center [transform:rotate(-10deg)]">
            {prop}
          </span>
        )}
      </div>
      <p
        className={`teong-line m-0 font-bold text-[var(--text-strong,#20262e)] ${compact ? "text-[15px]!" : "text-[17px]!"}`}
      >
        {line}
      </p>
      {action && onAction && (
        <button
          type="button"
          className={primary ? "btn primary" : "text-link text-[15px]"}
          onClick={onAction}
        >
          {action}
        </button>
      )}
    </section>
  );
}
