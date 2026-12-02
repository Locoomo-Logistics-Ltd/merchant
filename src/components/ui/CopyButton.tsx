"use client";

import { useState } from "react";
import { CopyIcon, CheckCircleIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

export function CopyButton({ value, label = "Copy", className }: { value: string; label?: string; className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2000);
  };

  return (
    <button type="button" onClick={copy} className={cn("inline-flex items-center gap-1 text-[12px] font-semibold text-brand-blue", className)}>
      {state === "copied" ? <CheckCircleIcon size={13} /> : <CopyIcon size={13} />}
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Select and copy" : label}</span>
    </button>
  );
}
