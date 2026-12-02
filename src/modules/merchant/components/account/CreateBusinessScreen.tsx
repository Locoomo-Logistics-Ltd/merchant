"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Input } from "@/components/ui";
import { merchantAccountService } from "@/core/api/services/merchant-account.service";
import { isApiError } from "@/core/api/errors";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { useAuth } from "@/modules/auth/hooks/use-auth";
import { useMerchantOverview } from "@/modules/merchant/hooks/use-merchant";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { useFreshUser } from "@/modules/merchant/hooks/use-fresh-user";
import { VerifyEmailBanner } from "@/modules/merchant/components/shell/VerifyEmailBanner";
import { Loading, MerchantError, Page } from "@/modules/merchant/components/shared/ui";
import { cn } from "@/lib/utils";
import type { MerchantType } from "@/core/types";

const CHOICES: { value: MerchantType; title: string; copy: string }[] = [
  { value: "business", title: "A registered business", copy: "You'll need your CAC certificate and RC/BN number." },
  { value: "individual", title: "An individual seller", copy: "Selling on your own? You'll need a government ID." },
];

export function CreateBusinessScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { logout } = useAuth();
  useFreshUser();
  const existing = useMerchantOverview();
  const [type, setType] = useState<MerchantType | null>(null);
  const [tradingName, setTradingName] = useState("");

  // Already a member: there's nothing to create.
  useEffect(() => {
    if (existing.data) router.replace(ROUTES.merchantHome);
  }, [existing.data, router]);

  const create = useMerchantAction({
    mutationFn: merchantAccountService.createAccount,
    success: "Your business was created. Complete the checklist to go live.",
    onSuccess: (overview) => {
      queryClient.setQueryData(QUERY_KEYS.merchantOverview, overview);
      router.replace(ROUTES.merchantOnboarding);
    },
  });

  if (existing.isLoading || existing.data) return <Loading />;

  const code = isApiError(existing.error) ? existing.error.code : null;
  const nameOk = tradingName.trim().length >= 2 && tradingName.trim().length <= 120;

  return (
    <div className="min-h-screen bg-bg-canvas">
      <Page title="Sell with Locoomo" description="Send parcels to your buyers through Locoomo pickup stations. Tell us who you are.">
        {(code === "EMAIL_NOT_VERIFIED" || (isApiError(create.error) && create.error.code === "EMAIL_NOT_VERIFIED")) && <VerifyEmailBanner />}
        {code && code !== "NOT_A_MERCHANT_MEMBER" && code !== "EMAIL_NOT_VERIFIED" && <MerchantError error={existing.error} />}

        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (type && nameOk && !create.isPending) create.mutate({ type, tradingName: tradingName.trim() });
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Type of seller">
            {CHOICES.map((choice) => (
              <button
                key={choice.value}
                type="button"
                role="radio"
                aria-checked={type === choice.value}
                onClick={() => setType(choice.value)}
                className={cn(
                  "text-left rounded-[14px] border-2 p-4",
                  type === choice.value ? "border-brand-blue bg-status-info-bg" : "border-border-default bg-bg-card"
                )}
              >
                <span className="block font-semibold text-[14px] text-text-primary">{choice.title}</span>
                <span className="block text-[12.5px] text-text-secondary mt-1">{choice.copy}</span>
              </button>
            ))}
          </div>
          <Input label="Trading name (what buyers see)" value={tradingName} maxLength={120} onChange={(e) => setTradingName(e.target.value)} />
          <MerchantError error={create.error} />
          <Button type="submit" size="lg" fullWidth disabled={!type || !nameOk} isLoading={create.isPending}>Create business</Button>
        </form>

        <p className="text-[12.5px] text-text-muted">
          Invited to a team? Open the link in your invitation email instead.
        </p>
        <button type="button" className="text-[13px] text-text-secondary self-start" onClick={() => logout()}>Log out</button>
      </Page>
    </div>
  );
}
