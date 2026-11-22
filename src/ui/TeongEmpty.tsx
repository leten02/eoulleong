import type { ReactNode } from "react";
import "./teong-empty.css";

// Empty states: a big handwritten word ("텅", "조용"…) with 포동이 lying against it, one short line, one action.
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
    <section className={`teong${compact ? " is-compact" : ""}`}>
      <div className="teong-stage" aria-hidden="true">
        <span className="teong-word">{word}</span>
        <img className="teong-podongi" src="/characters/eoulleong-resting.png" alt="" />
        {prop && <span className="teong-prop">{prop}</span>}
      </div>
      <p className="teong-line">{line}</p>
      {action && onAction && (
        <button type="button" className={primary ? "btn primary" : "text-link"} onClick={onAction}>
          {action}
        </button>
      )}
    </section>
  );
}
