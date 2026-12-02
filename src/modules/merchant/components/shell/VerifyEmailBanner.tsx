"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui";
import { MailIcon } from "@/components/icons";
import { securityService } from "@/core/api/services/security.service";
import { isApiError } from "@/core/api/errors";
import { useCurrentUser } from "@/store/auth.store";
import { describeMerchantError } from "@/modules/merchant/lib/errors";

/** Every merchant route needs a verified email (guide §4.5). */
export function VerifyEmailBanner() {
  const user = useCurrentUser();
  const queryClient = useQueryClient();
  const recheck = () => queryClient.invalidateQueries();

  const resend = useMutation({
    mutationFn: securityService.resendVerificationEmail,
    onError: (error) => {
      if (isApiError(error) && error.code === "EMAIL_ALREADY_VERIFIED") recheck();
    },
  });

  return (
    <div className="rounded-[14px] border border-status-warning bg-status-warning-bg p-3.5 flex flex-col gap-2" role="status">
      <p className="text-[13px] text-text-primary flex gap-2">
        <MailIcon size={16} className="shrink-0 mt-0.5" />
        <span>Verify your email to continue. We sent a link to <strong>{user?.email}</strong>.</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" isLoading={resend.isPending} onClick={() => resend.mutate()}>Resend email</Button>
        <Button size="sm" variant="ghost" onClick={recheck}>I&apos;ve verified it</Button>
        {resend.isSuccess && <span className="text-[12px] text-status-success">Sent. Check your inbox (and spam).</span>}
        {resend.error && <span className="text-[12px] text-status-danger">{describeMerchantError(resend.error).message}</span>}
      </div>
    </div>
  );
}
