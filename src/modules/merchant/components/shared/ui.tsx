"use client";

import Link from "next/link";
import { Badge, Button, Card, EmptyState, Modal, CopyButton } from "@/components/ui";
import { ErrorAlert } from "@/components/ui/error-alert";
import { ChevronLeftIcon, PackageIcon } from "@/components/icons";
import { cn } from "@/lib/utils";
import { describeMerchantError } from "@/modules/merchant/lib/errors";
import { shipmentStatusLook } from "@/modules/merchant/lib/labels";

export function Page({
  title, description, back, actions, children, wide,
}: {
  title: string;
  description?: string;
  back?: { href: string; label: string };
  actions?: React.ReactNode;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={cn("px-4 md:px-6 py-5 mx-auto w-full flex flex-col gap-4", wide ? "max-w-[1040px]" : "max-w-[720px]")}>
      {back && (
        <Link href={back.href} className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-brand-blue self-start">
          <ChevronLeftIcon size={14} /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-[22px] font-bold text-text-primary">{title}</h1>
          {description && <p className="text-[13px] text-text-secondary mt-1 max-w-[560px]">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function Section({ title, action, children }: { title?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card padding="md" className="flex flex-col gap-3">
      {(title || action) && (
        <div className="flex items-center justify-between gap-3">
          {title && <h2 className="font-semibold text-[15px] text-text-primary">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </Card>
  );
}

export function MerchantError({ error, title = "That didn't work", children }: { error: unknown; title?: string; children?: React.ReactNode }) {
  if (!error) return null;
  const view = describeMerchantError(error);
  return (
    <div role="alert">
      <ErrorAlert title={view.title ?? title} message={view.message} action={view.reference ? `Support reference: ${view.reference}` : undefined} />
      {children}
    </div>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10" role="status">
      <span className="w-5 h-5 rounded-full border-2 border-border-default border-t-brand-blue animate-spin" />
      <span className="text-[13px] text-text-muted">{label}</span>
    </div>
  );
}

/** Loading → error (with retry) → empty → rows → "Load more". */
export function ListState({
  list, empty, children,
}: {
  list: {
    items: unknown[]; isLoading: boolean; error: unknown; retry: () => void;
    hasMore?: boolean; loadMore?: () => void; isLoadingMore?: boolean;
  };
  empty: { title: string; description: string; action?: React.ReactNode; icon?: React.ReactNode };
  children: React.ReactNode;
}) {
  if (list.isLoading) return <Loading />;
  return (
    <>
      {!!list.error && (
        <MerchantError error={list.error} title="Couldn't load this">
          <Button size="sm" variant="outline" className="mt-2" onClick={list.retry}>Retry</Button>
        </MerchantError>
      )}
      {!list.error && list.items.length === 0 && (
        <EmptyState icon={empty.icon ?? <PackageIcon size={22} />} title={empty.title} description={empty.description} action={empty.action} />
      )}
      {list.items.length > 0 && children}
      {list.hasMore && (
        <Button variant="outline" size="sm" className="self-center" isLoading={list.isLoadingMore} onClick={list.loadMore}>
          Load more
        </Button>
      )}
    </>
  );
}

export function Rows({ children }: { children: React.ReactNode }) {
  return (
    <ul className="rounded-[16px] border border-border-default bg-bg-card divide-y divide-border-default overflow-hidden">
      {children}
    </ul>
  );
}

/** A list row: a primary line, a secondary line, and something on the right. */
export function Row({
  href, title, subtitle, meta, aside, lead,
}: {
  href?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  meta?: React.ReactNode;
  aside?: React.ReactNode;
  lead?: React.ReactNode;
}) {
  const body = (
    <div className="flex-1 min-w-0">
      <p className="text-[13.5px] font-semibold text-text-primary break-words">{title}</p>
      {subtitle && <p className="text-[12.5px] text-text-secondary break-words">{subtitle}</p>}
      {meta && <p className="text-[12px] text-text-muted break-words">{meta}</p>}
    </div>
  );
  return (
    <li className="flex items-center gap-3 p-3.5">
      {lead}
      {href ? <Link href={href} className="flex-1 min-w-0 flex">{body}</Link> : body}
      {aside && <div className="shrink-0 flex flex-col items-end gap-1.5">{aside}</div>}
    </li>
  );
}

export function Tabs<T extends string>({ value, onChange, options }: { value: T; onChange: (value: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div role="tablist" className="flex gap-2 overflow-x-auto pb-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "px-3.5 h-9 rounded-full border text-[12.5px] font-semibold whitespace-nowrap",
            value === option.value ? "border-brand-blue bg-status-info-bg text-brand-blue" : "border-border-default bg-bg-card text-text-secondary"
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Details({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-x-4 gap-y-1.5 text-[13px]">
      {items
        .filter(([, value]) => value !== null && value !== undefined && value !== "" && value !== false)
        .map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-text-muted">{label}</dt>
            <dd className="text-text-primary break-words mb-1.5 sm:mb-0">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

export function ShipmentBadge({ status }: { status: string }) {
  const look = shipmentStatusLook(status);
  return <Badge tone={look.tone}>{look.label}</Badge>;
}

export function ConfirmDialog({
  title, message, confirmLabel, danger, isPending, error, onConfirm, onClose, disabled, children,
}: {
  title: string;
  message: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  isPending?: boolean;
  error?: unknown;
  disabled?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Modal title={title} onClose={onClose} dismissible={!isPending}>
      <div className="flex flex-col gap-4">
        <div className="text-[13px] text-text-secondary leading-[1.6]">{message}</div>
        {children}
        <MerchantError error={error} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>Back</Button>
          <Button variant={danger ? "danger" : "primary"} isLoading={isPending} disabled={disabled} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** For an API key or signing secret, which the API returns exactly once. The caller must not keep it after `onClose`. */
export function SecretOnceDialog({ title, secret, warning, onClose }: { title: string; secret: string; warning: string; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose} dismissible={false}>
      <div className="flex flex-col gap-4">
        <p className="rounded-[10px] bg-bg-subtle p-3 font-mono text-[12.5px] break-all select-all text-text-primary">{secret}</p>
        <CopyButton value={secret} label="Copy" />
        <p className="text-[13px] text-status-warning leading-[1.6]">{warning}</p>
        <Button fullWidth onClick={onClose}>I&apos;ve stored it safely</Button>
      </div>
    </Modal>
  );
}
