import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, hint, id, ...props }, ref) => {
    const generatedId = React.useId();
    const areaId = id ?? generatedId;
    return (
      <div className="flex flex-col gap-1.5">
        {label && <label htmlFor={areaId} className="text-[13px] font-medium text-text-secondary">{label}</label>}
        <textarea
          ref={ref}
          id={areaId}
          aria-invalid={!!error}
          rows={3}
          className={cn(
            "w-full rounded-[12px] border bg-bg-card text-text-primary text-[14px] px-4 py-3",
            "placeholder:text-text-muted outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15",
            error ? "border-status-danger" : "border-border-default",
            className
          )}
          {...props}
        />
        {error ? (
          <p className="text-[12px] text-status-danger" role="alert">{error}</p>
        ) : hint ? (
          <p className="text-[12px] text-text-muted">{hint}</p>
        ) : null}
      </div>
    );
  }
);
Textarea.displayName = "Textarea";
