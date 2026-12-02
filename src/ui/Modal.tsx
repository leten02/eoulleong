import React, { useEffect, useRef } from "react";
import { ArrowLeft, X } from "lucide-react";
import "./modal-footer.css";
import { trackModalHistory } from "./modal-history";
export default function Modal({
  title,
  children,
  onClose,
  onBack,
  wide = false,
  variant = "default",
  footer,
  className = "",
}: {
  title: string;
  className?: string;
  children: React.ReactNode;
  onClose: () => void;
  onBack?: () => void;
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
      className={`modal ${className}${footer ? " has-footer" : ""}${wide ? " wide" : ""}${variant === "intro" ? " intro-modal" : variant === "guided" ? " guided-modal" : ""}`}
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
          {onBack && (
            <button
              type="button"
              className="modal-back"
              aria-label="모임 상세로 돌아가기"
              onClick={onBack}
            >
              <ArrowLeft size={20} />
            </button>
          )}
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
