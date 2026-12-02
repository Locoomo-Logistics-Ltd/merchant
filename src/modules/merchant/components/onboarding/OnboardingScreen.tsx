"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, type BadgeTone } from "@/components/ui";
import { CheckCircleIcon, ChevronDownIcon, ChevronRightIcon } from "@/components/icons";
import { merchantAccountService } from "@/core/api/services/merchant-account.service";
import { isApiError, objectDetails } from "@/core/api/errors";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { cn } from "@/lib/utils";
import { isStepDone, nextStep, stepHint, stepTitle } from "@/modules/merchant/lib/onboarding-steps";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { MERCHANT_STATUS_LABELS } from "@/modules/merchant/lib/labels";
import { MerchantError, Page } from "@/modules/merchant/components/shared/ui";
import { ProfileSection } from "./ProfileSection";
import { DocumentsSection } from "./DocumentsSection";
import { DirectorsSection } from "./DirectorsSection";
import { BankSection } from "./BankSection";
import { consumerAppLink } from "@/lib/consumer-app";
import type { ChecklistItem, MerchantStatus, SectionKey } from "@/core/types";

const MISSING_LABELS: Record<string, string> = {
  legalName: "registered / full name", category: "what you sell", contactEmail: "contact email", contactPhone: "contact phone",
  expectedMonthlyVolume: "parcels per month", "address.line1": "address", "address.city": "city", "address.state": "state",
  cacNumber: "RC / BN number", "documents.cac_certificate": "CAC certificate", directors: "an ID", bankAccount: "bank account", terms: "terms",
};

function cardState(item: ChecklistItem): { label: string; tone: BadgeTone } {
  if (item.review?.decision === "rejected") return { label: "Needs changes", tone: "danger" };
  if (!item.complete) return { label: "To do", tone: "warning" };
  if (item.review?.decision === "accepted") return { label: "Approved", tone: "success" };
  return { label: "Done", tone: "success" };
}

/** The legal pages live in the Locoomo app. */
function LegalLink({ path, children }: { path: string; children: React.ReactNode }) {
  const href = consumerAppLink(path);
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-brand-blue underline">{children}</a>
  ) : (
    <>{children}</>
  );
}

/** The KYC checklist (guide §7): one card per `onboarding.items` entry, in the server's order. */
export function OnboardingScreen() {
  const { overview, can } = useMerchant();
  const queryClient = useQueryClient();
  const { merchant, onboarding } = overview;
  const manage = can("account.manage");
  const editable = manage && onboarding.editable;
  const approved = merchant.status === "approved";
  const [open, setOpen] = useState<SectionKey | null>(() => nextStep(onboarding.items)?.key ?? null);
  // An element to bring into view once it's on screen; a new object each time, so repeat clicks work.
  const [target, setTarget] = useState<{ id: string } | null>(null);
  useEffect(() => {
    if (!target) return;
    const element = document.getElementById(target.id);
    element?.scrollIntoView({ behavior: "smooth", block: "start" });
    element?.focus({ preventScroll: true });
  }, [target]);
  const goToStep = (key: SectionKey) => {
    setOpen(key);
    setTarget({ id: `step-${key}` });
  };

  const submit = useMerchantAction({
    mutationFn: merchantAccountService.submit,
    invalidate: [QUERY_KEYS.merchantOverview],
    invalidateOnError: true,
    success: "Thanks! We usually review within one working day. We'll email you.",
    onSuccess: (next) => {
      queryClient.setQueryData(QUERY_KEYS.merchantOverview, next);
      setOpen(null);
      setTarget({ id: "next-action" });
    },
  });

  const flagged =
    isApiError(submit.error) && submit.error.code === "ONBOARDING_INCOMPLETE"
      ? ((objectDetails(submit.error).sections ?? []) as { key: SectionKey; missing: string[] }[])
      : [];

  const body: Record<SectionKey, React.ReactNode> = {
    // Contact details and the bank account stay editable after approval (guide §5.4).
    profile: <ProfileSection editable={editable || (manage && approved)} />,
    business_registration: <DocumentsSection editable={editable} />,
    directors: <DirectorsSection editable={editable} />,
    bank_account: <BankSection editable={editable || (manage && approved)} />,
    terms: <TermsSection editable={editable} />,
  };

  const total = onboarding.items.length;
  const doneCount = onboarding.items.filter(isStepDone).length;
  const upNext = nextStep(onboarding.items);
  const remaining = total - doneCount;
  const title = (key: SectionKey) => stepTitle(key, merchant.type);

  return (
    <Page title="Your business" description={`Status: ${MERCHANT_STATUS_LABELS[merchant.status] ?? merchant.status}`}>
      <NextAction
        status={merchant.status}
        manage={manage}
        editable={editable}
        done={doneCount}
        total={total}
        upNext={upNext}
        upNextTitle={upNext ? title(upNext.key) : ""}
        readyToSubmit={onboarding.readyToSubmit}
        onStep={goToStep}
        onSubmitStep={() => setTarget({ id: "submit-step" })}
      />

      <h2 className="text-[15px] font-semibold text-text-primary">
        {editable ? "Your to-do list" : "Your details"}
        <span className="block text-[12.5px] font-normal text-text-muted">Select a step to open it.</span>
      </h2>
      <ol className="flex flex-col gap-3">
        {onboarding.items.map((item, index) => {
          const state = cardState(item);
          const rejected = item.review?.decision === "rejected";
          const highlight = flagged.find((s) => s.key === item.key);
          const missing = highlight?.missing ?? item.missing;
          const done = isStepDone(item);
          const isOpen = open === item.key;
          const canEdit = editable || (manage && approved && (item.key === "profile" || item.key === "bank_account"));
          const isNext = editable && upNext?.key === item.key;
          const action = isOpen ? "Close" : !canEdit ? "View" : rejected ? "Fix" : done ? "Edit" : "Start";
          const following = nextStep(onboarding.items.filter((other) => other.key !== item.key));
          return (
            <li key={item.key}>
              <Card
                padding="none"
                className={cn("overflow-hidden", isNext && "border-2 border-brand-blue", (rejected || highlight) && "border-2 border-status-danger")}
              >
                <button
                  type="button"
                  id={`step-${item.key}`}
                  className="w-full scroll-mt-4 flex items-center gap-3 p-4 text-left cursor-pointer hover:bg-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : item.key)}
                >
                  {done ? (
                    <CheckCircleIcon size={32} className="shrink-0 text-status-success" />
                  ) : (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "shrink-0 w-8 h-8 rounded-full border-2 flex items-center justify-center text-[13px] font-bold",
                        rejected ? "border-status-danger text-status-danger" : isNext ? "border-brand-blue bg-brand-blue text-white" : "border-border-strong text-text-secondary"
                      )}
                    >
                      {index + 1}
                    </span>
                  )}
                  <span className="flex-1 min-w-0 flex flex-col items-start gap-1">
                    <span className="font-semibold text-[15px] text-text-primary">{title(item.key)}</span>
                    <Badge tone={state.tone}>{state.label}</Badge>
                  </span>
                  <span className="shrink-0 flex items-center gap-1 text-[13px] font-bold text-brand-blue">
                    {action}
                    {isOpen ? <ChevronDownIcon size={18} /> : <ChevronRightIcon size={18} />}
                  </span>
                </button>
                {(rejected || ((!item.complete || highlight) && missing.length > 0) || isOpen) && (
                  <div className="px-4 pb-4 flex flex-col gap-2">
                    {rejected && <p className="text-[13px] font-medium text-status-danger">{item.review?.reason}</p>}
                    {(!item.complete || highlight) && missing.length > 0 && (
                      <p className="text-[12.5px] text-text-secondary">
                        Still needed: {missing.map((key) => MISSING_LABELS[key] ?? key).join(", ")}
                      </p>
                    )}
                    {isOpen && (
                      <div className="border-t border-border-default pt-4 flex flex-col gap-4">
                        {canEdit && !done && <p className="text-[13px] text-text-primary">{stepHint(item.key, merchant.type)}</p>}
                        {body[item.key]}
                        {editable && done && (
                          <div className="rounded-[12px] bg-status-success-bg p-3 flex flex-wrap items-center justify-between gap-2" role="status">
                            <p className="text-[13px] font-semibold text-status-success">This step is done.</p>
                            <Button size="sm" onClick={() => (following ? goToStep(following.key) : setTarget({ id: "submit-step" }))}>
                              {following ? `Next: ${title(following.key)}` : "Next: submit for review"}
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            </li>
          );
        })}
      </ol>

      {editable && (
        <div id="submit-step" tabIndex={-1} className="scroll-mt-4 flex flex-col gap-2 focus:outline-none">
          <MerchantError error={submit.error} />
          <Button size="lg" disabled={!onboarding.readyToSubmit} isLoading={submit.isPending} onClick={() => submit.mutate()}>
            Submit for review
          </Button>
          {!onboarding.readyToSubmit && (
            <p className="text-[12.5px] text-text-secondary text-center">
              {remaining > 0
                ? `This button turns on when your to-do list is finished: ${remaining} ${remaining === 1 ? "step" : "steps"} left.`
                : "You can't submit yet. Check each step for anything that needs changing."}
            </p>
          )}
        </div>
      )}
    </Page>
  );
}

/** One plain answer to "what do I do now?", for every account status. */
function NextAction({
  status, manage, editable, done, total, upNext, upNextTitle, readyToSubmit, onStep, onSubmitStep,
}: {
  status: MerchantStatus;
  manage: boolean;
  editable: boolean;
  done: number;
  total: number;
  upNext: ChecklistItem | undefined;
  upNextTitle: string;
  readyToSubmit: boolean;
  onStep: (key: SectionKey) => void;
  onSubmitStep: () => void;
}) {
  let heading: string;
  let text: string;
  let button: React.ReactNode = null;
  const settingUp = status === "draft" || status === "changes_requested";

  if (status === "submitted" || status === "in_review") {
    heading = "Submitted. Nothing else to do for now";
    text = "We're reviewing your details, usually within one working day, and we'll email you. You can use test mode while you wait.";
    button = <Link href={ROUTES.merchantHome} className="self-start text-[13px] font-bold text-brand-blue">Go to Home</Link>;
  } else if (status === "approved") {
    heading = "You're approved";
    text = "To work with real data, select Live in the Test | Live switch at the top. Home shows what's left on your go-live checklist.";
    button = <Link href={ROUTES.merchantHome} className="self-start text-[13px] font-bold text-brand-blue">Go to Home</Link>;
  } else if (status === "rejected") {
    heading = "This account wasn't approved";
    text = "You can't change or resubmit these details. The account owner can close the account in Settings.";
  } else if (status === "suspended") {
    heading = "This account is suspended";
    text = "Contact your account manager.";
  } else if (settingUp && !manage) {
    heading = "Waiting for your business to be set up";
    text = "Ask the account owner or an admin to finish these steps.";
  } else if (editable && upNext) {
    const fix = upNext.review?.decision === "rejected";
    heading = fix ? `Next: fix ${upNextTitle}` : `Next: ${upNextTitle}`;
    text = `Finish all ${total} steps, then submit your business for review.`;
    button = <Button className="self-start" onClick={() => onStep(upNext.key)}>{fix ? "Fix this step" : "Open this step"}</Button>;
  } else if (editable && readyToSubmit) {
    heading = "All steps are done. Now submit";
    text = "Your business isn't sent to us until you select Submit for review.";
    button = <Button className="self-start" onClick={onSubmitStep}>Go to submit</Button>;
  } else {
    heading = "Check your details";
    text = "You can't submit yet. Check each step below.";
  }

  return (
    <div id="next-action" tabIndex={-1} className="scroll-mt-4 focus:outline-none">
      <Card padding="md" className="flex flex-col gap-3 border-2 border-brand-blue bg-status-info-bg">
        <p className="text-[11.5px] font-bold uppercase tracking-wide text-brand-blue">What to do next</p>
        <div>
          <h2 className="font-display text-[18px] font-bold text-text-primary">{heading}</h2>
          <p className="mt-1 text-[13px] text-text-secondary">{text}</p>
        </div>
        {editable && (
          <div className="flex flex-col gap-1.5">
            <div className="h-2 rounded-full bg-bg-card overflow-hidden" role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
              <div className="h-full rounded-full bg-brand-blue transition-all" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
            </div>
            <p className="text-[12px] font-semibold text-text-primary">{done} of {total} steps done</p>
          </div>
        )}
        {button}
      </Card>
    </div>
  );
}

function TermsSection({ editable }: { editable: boolean }) {
  const { overview } = useMerchant();
  const queryClient = useQueryClient();
  const { terms } = overview.merchant;
  const [agreed, setAgreed] = useState(false);
  const upToDate = terms.acceptedVersion === terms.currentVersion;

  const accept = useMerchantAction({
    mutationFn: () => merchantAccountService.acceptTerms(terms.currentVersion),
    success: "Terms accepted.",
    onSuccess: (next) => queryClient.setQueryData(QUERY_KEYS.merchantOverview, next),
    invalidate: [QUERY_KEYS.merchantOverview],
    invalidateOnError: true,
  });

  return (
    <div className="flex flex-col gap-3 text-[13px] text-text-secondary">
      {upToDate ? (
        <p>You accepted version {terms.acceptedVersion}.</p>
      ) : (
        <>
          <p>
            Version {terms.currentVersion}. Read the <LegalLink path="/terms">terms</LegalLink>{" "}
            and <LegalLink path="/privacy">privacy policy</LegalLink>.
          </p>
          {editable && (
            <>
              <label className="flex items-start gap-2 text-text-primary">
                <input type="checkbox" className="mt-0.5" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                I agree to the Merchant Terms and Data Processing Agreement
              </label>
              <MerchantError error={accept.error} />
              <Button variant="outline" disabled={!agreed} isLoading={accept.isPending} onClick={() => accept.mutate()}>Accept terms</Button>
            </>
          )}
        </>
      )}
    </div>
  );
}
