import { useId, useLayoutEffect } from "react";

// Ends the page landscape just below `edge` (pass a callback-ref state so late mounts are seen), so text after it always sits on the plain page.
// Several screens use this; only the one that wrote the height last may clear it.
// clearHill: the plates' hill fills the bottom ~17% of the band at the left edge, so text ends above it.
const hill = 0.17;
export function useSceneEdge(edge: HTMLElement | null, active = true, gap = 18, clearHill = false) {
  const owner = useId();
  useLayoutEffect(() => {
    const body = edge?.closest<HTMLElement>(".app-body");
    if (!active || !edge || !body) return;
    const update = () => {
      const bottom =
        edge.getBoundingClientRect().bottom - body.getBoundingClientRect().top + body.scrollTop;
      const height = Math.ceil(clearHill ? (bottom + gap) / (1 - hill) : bottom + gap);
      body.dataset.sceneEdge = owner;
      body.style.setProperty("--page-scene-height", `${height}px`);
      body.style.setProperty("--scene-edge-space", `${height - Math.ceil(bottom)}px`);
    };
    const observer = new ResizeObserver(update);
    observer.observe(edge);
    const main = edge.closest("main");
    if (main) observer.observe(main);
    window.addEventListener("resize", update);
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      if (body.dataset.sceneEdge === owner) {
        delete body.dataset.sceneEdge;
        body.style.removeProperty("--page-scene-height");
        body.style.removeProperty("--scene-edge-space");
      }
    };
  }, [edge, active, gap, clearHill, owner]);
}
