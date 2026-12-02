"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card } from "@/components/ui";
import { merchantAccountService } from "@/core/api/services/merchant-account.service";
import { isApiError, objectDetails } from "@/core/api/errors";
import { ROUTES } from "@/core/config/constants";
import { useAuthStore } from "@/store/auth.store";
import { useAuth } from "@/modules/auth/hooks/use-auth";
import { rememberPostAuthRedirect } from "@/modules/auth/lib/post-auth-redirect";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { VerifyEmailBanner } from "@/modules/merchant/components/shell/VerifyEmailBanner";
import { Loading, MerchantError, Page } from "@/modules/merchant/components/shared/ui";
import { ROLE_LABELS } from "@/modules/merchant/lib/labels";

/** `/accept-invite?token=` — the preview works signed out; accepting needs the invited email (guide §8.3). */
export function AcceptMerchantInviteScreen() {
  const token = useSearchParams().get("token") ?? "";
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.session?.user);
  const isInitializing = useAuthStore((s) => s.isInitializing);
  const { logout, isLoggingOut } = useAuth();

  const preview = useQuery({
    queryKey: ["merchant-invite-preview", token],
    queryFn: () => merchantAccountService.previewInvite(token),
    enabled: !!token,
    retry: false,
    gcTime: 0,
  });

  const accept = useMerchantAction({
    mutationFn: () => merchantAccountService.acceptInvite(token),
    success: "You've joined the team.",
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ["merchant"] });
      router.replace(ROUTES.merchantHome);
    },
  });

  // Keep the token through sign-up, email verification and login.
  const remember = () => rememberPostAuthRedirect(`${ROUTES.merchantAcceptInvite}?token=${encodeURIComponent(token)}`);
  const errorCode = isApiError(accept.error) ? accept.error.code : null;

  return (
    <div className="min-h-screen bg-bg-canvas">
      <Page title="Team invitation">
        {!token || (isApiError(preview.error) && preview.error.code === "INVALID_MERCHANT_INVITE") ? (
          <Card padding="lg"><p className="text-[14px] text-text-secondary">This invitation has expired or was already used. Ask for a new one.</p></Card>
        ) : preview.isLoading || isInitializing ? (
          <Loading />
        ) : !preview.data ? (
          <>
            <MerchantError error={preview.error} />
            <Button variant="outline" onClick={() => preview.refetch()}>Retry</Button>
          </>
        ) : (
          <Card padding="lg" className="flex flex-col gap-4">
            <p className="text-[14px] text-text-primary leading-[1.6]">
              <strong>{preview.data.merchantName}</strong> invited <strong>{preview.data.email}</strong> to join as{" "}
              {ROLE_LABELS[preview.data.role] ?? preview.data.role}.
            </p>
            {!user ? (
              <>
                <p className="text-[13px] text-text-secondary">
                  Sign in with that email. New to Locoomo? Create an account with it and verify your email, then open this link again if you aren&apos;t brought back.
                </p>
                <Link href={ROUTES.login} onClick={remember}><Button fullWidth>Sign in</Button></Link>
                <Link href={ROUTES.createAccount} onClick={remember}><Button fullWidth variant="outline">Create an account</Button></Link>
              </>
            ) : (
              <>
                <p className="text-[13px] text-text-secondary">You&apos;re signed in as {user.email}.</p>
                {errorCode === "EMAIL_NOT_VERIFIED" && <VerifyEmailBanner />}
                {errorCode === "INVITE_EMAIL_MISMATCH" ? (
                  <p className="text-[13px] text-status-danger" role="alert">
                    This invitation is for {String(objectDetails(accept.error).email ?? preview.data.email)}. Sign out and sign in with that address.
                  </p>
                ) : (
                  <MerchantError error={accept.error} />
                )}
                <Button fullWidth isLoading={accept.isPending} onClick={() => accept.mutate()}>Accept invitation</Button>
                <Button fullWidth variant="ghost" isLoading={isLoggingOut} onClick={() => { remember(); logout(); }}>
                  Use a different account
                </Button>
              </>
            )}
          </Card>
        )}
      </Page>
    </div>
  );
}
