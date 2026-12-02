"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Button, CopyButton } from "@/components/ui";
import { merchantMoneyService } from "@/core/api/services/merchant-money.service";
import { isApiError } from "@/core/api/errors";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { Details, MerchantError, Section } from "@/modules/merchant/components/shared/ui";

/** The live wallet's dedicated bank-transfer account (guide §15.6). */
export function FundingAccountCard() {
  const { can } = useMerchant();
  const key = QUERY_KEYS.merchantScoped("live", "funding-account");
  const query = useQuery({ queryKey: key, queryFn: () => merchantMoneyService.getFundingAccount("live"), retry: false });
  const open = useMerchantAction({ mutationFn: merchantMoneyService.openFundingAccount, invalidate: [key], success: "Your account number is ready." });
  const account = query.data;

  return (
    <Section title="Fund your wallet by bank transfer">
      {account ? (
        <>
          <Details items={[
            ["Bank", account.bankName],
            ["Account number", <span key="n" className="inline-flex items-center gap-2"><span className="font-mono">{account.accountNumber}</span><CopyButton value={account.accountNumber} /></span>],
            ["Account name", account.accountName],
          ]} />
          <p className="text-[12.5px] text-text-muted">Transfers usually arrive within minutes. No fees.</p>
        </>
      ) : query.isSuccess && can("wallet.manage") ? (
        <Button size="sm" className="self-start" isLoading={open.isPending} onClick={() => open.mutate()}>Get my account number</Button>
      ) : query.isSuccess ? (
        <p className="text-[13px] text-text-secondary">No account number yet.</p>
      ) : null}
      <MerchantError error={query.error ?? open.error}>
        {isApiError(open.error) && open.error.code === "CONTACT_DETAILS_REQUIRED" && (
          <Link href={ROUTES.merchantOnboarding} className="text-[13px] font-semibold text-brand-blue">Open your business profile</Link>
        )}
      </MerchantError>
    </Section>
  );
}
