"use client";

import { useEffect, useRef } from "react";
import { Icon } from "@/components/icon";

export function Modal({label, children, onDismiss, wide = false}: {
  label: string;
  children: React.ReactNode;
  onDismiss: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const onBackdrop = useRef(false);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} aria-label={label} className={wide ? "sheet sheet-wide" : "sheet"}
    onCancel={(event) => { event.preventDefault(); onDismiss(); }}
    onPointerDown={(event) => { onBackdrop.current = event.target === event.currentTarget; }}
    onClick={(event) => { if (onBackdrop.current && event.target === event.currentTarget) onDismiss(); }}>
    <div className="sheet-content">
      <button type="button" className="icon-btn sheet-close" onClick={onDismiss} aria-label="Закрыть"><Icon name="close" /></button>
      {children}
    </div>
  </dialog>;
}
