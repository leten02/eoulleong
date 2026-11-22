import { useState, type ReactNode } from "react";
import { useSceneEdge } from "./scene-edge";
import MascotMotion, { type MascotAction } from "../characters/MascotMotion";

export default function PageScene({
  title,
  speech,
  action = "wait",
  character,
  children,
  compact = false,
}: {
  title: string;
  speech: string;
  action?: MascotAction;
  character?: ReactNode;
  children?: ReactNode;
  compact?: boolean;
}) {
  const [ground, setGround] = useState<HTMLDivElement | null>(null);
  useSceneEdge(ground);
  return (
    <section className={`page-character-scene${compact ? " is-compact" : ""}`} aria-label={title}>
      <div className="page-character-ground" ref={setGround}>
        <span className="page-character-speech">{speech}</span>
        <div className="page-character-art" aria-hidden="true">
          {character || <MascotMotion action={action} />}
        </div>
      </div>
      {!compact && (
        <div className="page-character-copy">
          <h1>{title}</h1>
          {children}
        </div>
      )}
    </section>
  );
}
