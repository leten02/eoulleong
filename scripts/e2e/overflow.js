(() => {
  const out = [];
  const boxes = [...document.querySelectorAll("body *")].filter((el) => {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    const bg = cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== "transparent";
    const bd = parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderLeftWidth) > 0;
    return (
      (bg || bd) &&
      parseFloat(cs.borderRadius) > 0 &&
      el.getBoundingClientRect().width > 20 &&
      el.getBoundingClientRect().width < innerWidth - 4
    );
  });
  for (const box of boxes) {
    const b = box.getBoundingClientRect();
    const cs = getComputedStyle(box);
    if (/(auto|scroll|hidden|clip)/.test(cs.overflow + cs.overflowX + cs.overflowY)) continue;
    for (const k of box.querySelectorAll("img,svg,span,strong,small,b,em,p,button,a,input,label")) {
      if (k.closest("svg") && k.tagName !== "svg") continue;
      const r = k.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const kcs = getComputedStyle(k);
      if (kcs.position === "absolute" || kcs.position === "fixed") continue;
      const o = Math.max(b.left - r.left, r.right - b.right, b.top - r.top, r.bottom - b.bottom);
      if (o > 2) {
        out.push(
          `${(box.className || box.tagName).toString().slice(0, 40)} > ${(k.className?.baseVal ?? k.className ?? k.tagName).toString().slice(0, 30) || k.tagName} +${Math.round(o)}px "${(k.textContent || "").trim().slice(0, 20)}"`,
        );
        break;
      }
    }
  }
  return [...new Set(out)].slice(0, 25).join("\n") || "clean";
})();
