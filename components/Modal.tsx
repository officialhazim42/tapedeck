"use client";
import { useEffect, useRef } from "react";

/** Native <dialog>: focus is trapped, Escape closes, focus returns to the opener. */
export default function Modal({ title, onClose, children, drawer = false }: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => {
      d.close();
      opener?.focus();
    };
  }, []);
  return (
    <dialog ref={ref} className={`panel modal ${drawer ? "drawer" : ""}`} aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => e.target === ref.current && onClose()}>
      <div className="modal-head">
        <h2 className="engraved">{title}</h2>
        <button type="button" className="btn small" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <div className="modal-body" tabIndex={0}>{children}</div>
    </dialog>
  );
}
