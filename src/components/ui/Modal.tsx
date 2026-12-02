"use client";

import { useEffect, useId, useRef } from "react";
import { XIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

interface ModalProps {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  /** `false` for dialogs that must be acted on (a secret shown once, an in-flight action). */
  dismissible?: boolean;
  className?: string;
}

/** Centred dialog on desktop, bottom sheet on mobile. Mount it only while open. */
export function Modal({ title, children, onClose, dismissible = true, className }: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    // Respect an `autoFocus` inside; otherwise focus the panel.
    if (!panelRef.current?.contains(document.activeElement)) panelRef.current?.focus();
    return () => previous?.focus?.();
  }, []);

  useEffect(() => {
    if (!dismissible) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dismissible]);

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4">
      <div className="absolute inset-0 bg-black/50" aria-hidden="true" onClick={dismissible ? onClose : undefined} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "relative w-full sm:max-w-[480px] max-h-[90vh] overflow-y-auto bg-bg-card rounded-t-[20px] sm:rounded-[18px] p-5 outline-none",
          className
        )}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <h2 id={titleId} className="font-display text-[17px] font-bold text-text-primary">{title}</h2>
          {dismissible && (
            <button type="button" onClick={onClose} aria-label="Close" className="text-text-muted">
              <XIcon size={18} />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
