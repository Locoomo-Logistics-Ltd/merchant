"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Input } from "@/components/ui";
import { merchantAccountService } from "@/core/api/services/merchant-account.service";
import { merchantMoneyService } from "@/core/api/services/merchant-money.service";
import { isApiError } from "@/core/api/errors";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { useAuth } from "@/modules/auth/hooks/use-auth";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { formatKobo } from "@/modules/merchant/lib/format";
import { ConfirmDialog, Page, Section } from "@/modules/merchant/components/shared/ui";

export function SettingsScreen() {
  const { overview, can } = useMerchant();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { logout, isLoggingOut } = useAuth();
  const [dialog, setDialog] = useState<"leave" | "close" | null>(null);
  const [typed, setTyped] = useState("");

  const gone = () => {
    router.replace(ROUTES.merchantCreate);
    queryClient.removeQueries({ queryKey: ["merchant"] });
  };
  const leave = useMerchantAction({ mutationFn: merchantAccountService.leaveTeam, success: "You've left the team.", onSuccess: gone });
  const close = useMerchantAction({ mutationFn: merchantAccountService.closeAccount, success: "The business account was closed.", onSuccess: gone });

  // Shown before closing: any money left is refunded.
  const liveWallet = useQuery({
    queryKey: QUERY_KEYS.merchantScoped("live", "wallet"),
    queryFn: () => merchantMoneyService.getWallet("live"),
    enabled: dialog === "close",
    retry: false,
  });
  const balance = liveWallet.data?.balanceKobo ?? 0;
  const isOwner = overview.me.role === "owner";
  const closeAllowed = ["draft", "changes_requested", "approved", "rejected"].includes(overview.merchant.status);

  return (
    <Page title="General">
      <Section title="Account">
        <Link href={ROUTES.merchantSecurity} className="text-[13px] font-semibold text-brand-blue">Security and two-factor authentication</Link>
        <Button variant="outline" size="sm" className="self-start" isLoading={isLoggingOut} onClick={() => logout()}>Log out</Button>
      </Section>

      {!isOwner && (
        <Section title="Leave this team">
          <p className="text-[13px] text-text-secondary">You&apos;ll lose access to {overview.merchant.tradingName}.</p>
          <Button variant="danger" size="sm" className="self-start" onClick={() => setDialog("leave")}>Leave team</Button>
        </Section>
      )}

      {can("ownership") && (
        <Section title="Danger zone">
          <p className="text-[13px] text-text-secondary">
            Closing removes the whole team and revokes open invitations. Everyone keeps their personal Locoomo sign-in.
          </p>
          {!closeAllowed && <p className="text-[12.5px] text-status-warning">You can&apos;t close the account while it&apos;s under review or suspended.</p>}
          <Button variant="danger" size="sm" className="self-start" disabled={!closeAllowed} onClick={() => { close.reset(); setTyped(""); setDialog("close"); }}>
            Close account
          </Button>
        </Section>
      )}

      {dialog === "leave" && (
        <ConfirmDialog title="Leave this team?" danger confirmLabel="Leave team" message="You'll need a new invitation to come back."
          isPending={leave.isPending} error={leave.error} onClose={() => setDialog(null)} onConfirm={() => leave.mutate()} />
      )}
      {dialog === "close" && (
        <ConfirmDialog title="Close this business account?" danger confirmLabel="Close account"
          message={<>This can&apos;t be undone. Type <strong>{overview.merchant.tradingName}</strong> to confirm.</>}
          disabled={typed.trim() !== overview.merchant.tradingName}
          isPending={close.isPending} error={close.error} onClose={() => setDialog(null)} onConfirm={() => close.mutate()}>
          {balance > 0 && <p className="text-[13px] text-text-primary">{formatKobo(balance)} will be refunded to your verified bank account.</p>}
          <Input label="Trading name" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          {isApiError(close.error) && close.error.code === "MERCHANT_CLOSE_BLOCKED" && (
            <Link href={ROUTES.merchantShipments} className="text-[12.5px] font-semibold text-brand-blue">View shipments</Link>
          )}
        </ConfirmDialog>
      )}
    </Page>
  );
}
