"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { TourStep } from "./tour-steps";

interface Box { top: number; left: number; width: number; height: number }
interface Layout { spot: Box | null; card: React.CSSProperties; underMore: boolean }

const GAP = 14;
const CARD_WIDTH = 360;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, Math.max(min, max)));

/** The on-screen element for a target: the sidebar and the phone tabs both carry it, only one is shown. */
function findVisible(target: string): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`)].find((el) => el.getClientRects().length > 0);
}

function place(step: TourStep, cardHeight: number): Layout {
  const centred: React.CSSProperties = { top: "50%", left: "50%", transform: "translate(-50%, -50%)" };
  if (!step.target) return { spot: null, card: centred, underMore: false };

  let element = findVisible(step.target);
  // On a phone, links that don't fit the bottom bar are behind "More".
  const underMore = !element;
  element ??= findVisible("more");
  if (!element) return { spot: null, card: centred, underMore: false };

  element.scrollIntoView({ block: "nearest" });
  const r = element.getBoundingClientRect();
  const spot = { top: r.top - 4, left: r.left - 4, width: r.width + 8, height: r.height + 8 };
  const { innerWidth: width, innerHeight: height } = window;

  if (width < 768) {
    // Take the half of the screen the highlighted item isn't in.
    const below = r.top + r.height / 2 < height / 2;
    return { spot, underMore, card: below ? { left: 12, right: 12, bottom: 12 } : { left: 12, right: 12, top: 12 } };
  }
  const besideSidebar = r.right < 280;
  return {
    spot,
    underMore,
    card: besideSidebar
      ? { left: r.right + GAP, top: clamp(r.top - 8, 12, height - cardHeight - 12), width: CARD_WIDTH }
      : { left: clamp(r.right - CARD_WIDTH, 12, width - CARD_WIDTH - 12), top: clamp(r.bottom + GAP, 12, height - cardHeight - 12), width: CARD_WIDTH },
  };
}

interface TourProps {
  steps: TourStep[];
  /** What the last step offers besides closing, e.g. "Continue setup". */
  finishAction?: { label: string; onSelect: () => void };
  /** Skipped, closed with Escape, or finished. */
  onClose: () => void;
}

/** A skippable walkthrough over the dashboard. Mount it only while open. */
export function Tour({ steps, finishAction, onClose }: TourProps) {
  const [index, setIndex] = useState(0);
  const [layout, setLayout] = useState<Layout | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const bodyId = useId();

  // The steps can shrink if the person's role changes mid-tour.
  const position = Math.min(index, steps.length - 1);
  const step = steps[position];
  const first = position === 0;
  const last = position === steps.length - 1;

  useLayoutEffect(() => {
    const update = () => setLayout(place(step, card.current?.offsetHeight ?? 0));
    update();
    // Once more after the card has its new text, so its height is right.
    const frame = requestAnimationFrame(update);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [step]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    return () => previous?.focus?.();
  }, []);
  // Screen readers announce each new step, and Tab starts from the card.
  useEffect(() => { card.current?.focus(); }, [position]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") onClose();
    if (e.key !== "Tab") return;
    // Keep keyboard focus inside the tutorial while it covers the page.
    const buttons = [...(card.current?.querySelectorAll<HTMLElement>("button:not([disabled])") ?? [])];
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    const next = e.shiftKey ? (at <= 0 ? buttons.length - 1 : at - 1) : (at + 1) % buttons.length;
    e.preventDefault();
    buttons[next]?.focus();
  };

  return (
    <div className="fixed inset-0 z-[70]" onKeyDown={onKeyDown}>
      {/* Blocks clicks on the page. With a highlight, its shadow does the dimming. */}
      <div className={cn("absolute inset-0", !layout?.spot && "bg-black/60")} aria-hidden="true" onPointerDown={(e) => e.preventDefault()} />
      {layout?.spot && (
        <div
          aria-hidden="true"
          data-tour-spot
          className="absolute rounded-[12px] border-2 border-brand-blue pointer-events-none transition-all duration-200"
          style={{ ...layout.spot, boxShadow: "0 0 0 9999px rgba(0,0,0,0.6)" }}
        />
      )}
      <div
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        tabIndex={-1}
        className="absolute max-h-[calc(100dvh-24px)] overflow-y-auto rounded-[18px] bg-bg-card p-5 shadow-[var(--shadow-raised)] outline-none flex flex-col gap-3"
        // Hidden until placed, without taking away focus.
        style={{ ...(step.target ? layout?.card : { top: "50%", left: "50%", transform: "translate(-50%, -50%)", width: "min(440px, calc(100vw - 24px))" }), opacity: layout ? 1 : 0 }}
      >
        {!first && <p className="text-[11.5px] font-bold uppercase tracking-wide text-brand-blue">Step {position} of {steps.length - 1}</p>}
        <h2 id={titleId} className="font-display text-[18px] font-bold text-text-primary">{step.title}</h2>
        <div id={bodyId} className="flex flex-col gap-3 text-[13.5px] text-text-secondary">
          <p>{step.body}</p>
          {step.points && (
            <ol className="flex flex-col gap-2">
              {step.points.map((point, i) => (
                <li key={point} className="flex gap-2.5">
                  <span aria-hidden="true" className="shrink-0 w-6 h-6 rounded-full bg-status-info-bg text-brand-blue text-[12px] font-bold flex items-center justify-center">{i + 1}</span>
                  <span className="text-text-primary">{point}</span>
                </li>
              ))}
            </ol>
          )}
          {layout?.underMore && <p className="font-semibold text-text-primary">On this screen, you&apos;ll find it under More.</p>}
        </div>

        {first ? (
          <div className="flex flex-col gap-2 pt-1">
            <Button onClick={() => setIndex(1)}>Show me around</Button>
            <Button variant="ghost" onClick={onClose}>Skip tutorial</Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2 pt-1">
            {last && finishAction && <Button onClick={() => { onClose(); finishAction.onSelect(); }}>{finishAction.label}</Button>}
            <div className="flex items-center justify-between gap-2">
              {last ? <span /> : <button type="button" className="text-[13px] font-semibold text-text-muted h-9 px-1" onClick={onClose}>Skip tutorial</button>}
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setIndex(position - 1)}>Back</Button>
                {last
                  ? <Button size="sm" variant={finishAction ? "outline" : "primary"} onClick={onClose}>Finish</Button>
                  : <Button size="sm" onClick={() => setIndex(position + 1)}>Next</Button>}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
