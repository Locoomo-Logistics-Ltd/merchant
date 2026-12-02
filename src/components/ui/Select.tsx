import * as React from "react";
import { ChevronDownIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

/** Native `<select>` matching `Input`'s surface. */
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, id, children, ...props }, ref) => {
    const generatedId = React.useId();
    const selectId = id ?? generatedId;
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={selectId} className="text-[13px] font-medium text-text-secondary">{label}</label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            aria-invalid={!!error}
            className={cn(
              "w-full h-12 rounded-[12px] border bg-bg-card text-text-primary text-[14px] pl-4 pr-10 appearance-none",
              "outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15 disabled:opacity-60",
              error ? "border-status-danger" : "border-border-default",
              className
            )}
            {...props}
          >
            {children}
          </select>
          <ChevronDownIcon size={15} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
        </div>
        {error && <p className="text-[12px] text-status-danger" role="alert">{error}</p>}
      </div>
    );
  }
);
Select.displayName = "Select";
