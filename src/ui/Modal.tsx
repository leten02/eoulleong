import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
import "./modal-footer.css";
import { trackModalHistory } from "./modal-history";
export default function Modal({
  title,
  children,
  onClose,
  wide = false,
  variant = "default",
  footer,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  wide?: boolean;
  footer?: React.ReactNode;
  variant?: "default" | "intro" | "guided";
}) {
  const ref = useRef<HTMLDialogElement>(null),
    scroll = useRef<HTMLDivElement>(null),
    close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const el = ref.current,
      opener = document.activeElement,
      releaseHistory = trackModalHistory(() => close.current());
    el?.showModal();
    return () => {
      el?.close();
      releaseHistory();
      requestAnimationFrame(() => {
        if (document.querySelector("dialog[open]")) return;
        if (opener instanceof HTMLElement && opener.isConnected)
          opener.focus({ preventScroll: true });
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
      className={`modal${footer ? " has-footer" : ""}${wide ? " wide" : ""}${variant === "intro" ? " intro-modal" : variant === "guided" ? " guided-modal" : ""}`}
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
      {footer && <div className="modal-footer">{footer}</div>}
    </dialog>
  );
}
