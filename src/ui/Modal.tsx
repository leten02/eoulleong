import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
let nextOverlay = 0;
export default function Modal({
  title,
  children,
  onClose,
  wide = false,
  variant = "default",
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  wide?: boolean;
  variant?: "default" | "intro" | "greeting" | "guided";
}) {
  const ref = useRef<HTMLDialogElement>(null),
    scroll = useRef<HTMLDivElement>(null),
    close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const el = ref.current,
      opener = document.activeElement,
      token = `dialog-${++nextOverlay}`;
    const state = history.state && typeof history.state === "object" ? history.state : {};
    // Replacing an event/login/form sheet reuses one overlay entry instead of stacking them.
    if (state.eoulleongOverlay)
      history.replaceState({ ...state, eoulleongOverlay: token }, "", location.href);
    else history.pushState({ ...state, eoulleongOverlay: token }, "", location.href);
    function back() {
      if (history.state?.eoulleongOverlay !== token) close.current();
    }
    window.addEventListener("popstate", back);
    el?.showModal();
    return () => {
      window.removeEventListener("popstate", back);
      el?.close();
      requestAnimationFrame(() => {
        if (document.querySelector("dialog[open]")) return;
        if (opener instanceof HTMLElement && opener.isConnected)
          opener.focus({ preventScroll: true });
        if (history.state?.eoulleongOverlay === token) history.back();
      });
    };
  }, []);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0;
    ref.current?.querySelector<HTMLElement>(".modal-head h2")?.focus({ preventScroll: true });
  }, [title]);
  return (
    <dialog
      ref={ref}
      className={`modal${wide ? " wide" : ""}${variant === "intro" ? " intro-modal" : variant === "greeting" ? " greeting-modal" : variant === "guided" ? " guided-modal" : ""}`}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={scroll} className="modal-scroll">
        <div className="modal-head">
          <h2 tabIndex={-1}>{title}</h2>
          <button type="button" className="icon-btn" aria-label="닫기" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
