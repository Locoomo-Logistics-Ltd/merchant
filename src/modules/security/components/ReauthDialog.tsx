"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button, Input, Modal } from "@/components/ui";
import { ErrorAlert } from "@/components/ui/error-alert";
import { securityService } from "@/core/api/services/security.service";
import { getErrorMessage, isApiError } from "@/core/api/errors";
import { env } from "@/core/config/env";
import { QUERY_KEYS } from "@/core/config/constants";
import { GoogleAuthButton } from "@/modules/auth/components/auth/GoogleAuthButton";
import type { ReauthPayload } from "@/core/types";

function reauthErrorMessage(error: unknown): string {
  if (isApiError(error)) {
    if (error.code === "INVALID_CREDENTIALS") return "That didn't match. Try again.";
    if (error.code === "INVALID_MFA_CODE") return "That code didn't work. Try the newest one.";
    if (error.code === "RATE_LIMITED") return "Too many attempts. Wait a minute and try again.";
  }
  return getErrorMessage(error);
}

/** "Confirm it's you" — asks for the strongest factor the account has (guide §4.3). */
export function ReauthDialog({ onDone }: { onDone: (confirmed: boolean) => void }) {
  const [value, setValue] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);

  const status = useQuery({ queryKey: QUERY_KEYS.mfaStatus, queryFn: securityService.getMfaStatus });
  const reauth = useMutation({
    mutationFn: (payload: ReauthPayload) => securityService.reauth(payload),
    onSuccess: () => onDone(true),
    // Never keep the password or code around after the attempt.
    gcTime: 0,
  });

  const hasMfa = !!status.data?.enabled;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!value.trim() || reauth.isPending) return;
    if (!hasMfa) reauth.mutate({ password: value });
    else if (useRecovery) reauth.mutate({ recoveryCode: value.trim() });
    else reauth.mutate({ code: value.replace(/\s/g, "") });
  };

  return (
    <Modal title="Confirm it's you" onClose={() => onDone(false)}>
      <p className="text-[13px] text-text-secondary mb-4">
        For your security, confirm your identity to continue.
      </p>
      {status.isLoading ? (
        <p className="text-[13px] text-text-muted">Loading…</p>
      ) : status.isError ? (
        <ErrorAlert title="Couldn't check your sign-in options" message={getErrorMessage(status.error)} />
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <Input
            key={`${hasMfa}-${useRecovery}`}
            label={!hasMfa ? "Password" : useRecovery ? "Recovery code" : "6-digit authenticator code"}
            type={!hasMfa ? "password" : "text"}
            autoComplete={!hasMfa ? "current-password" : useRecovery ? "off" : "one-time-code"}
            inputMode={hasMfa && !useRecovery ? "numeric" : "text"}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoFocus
          />
          {reauth.error && <p className="text-[12.5px] text-status-danger" role="alert">{reauthErrorMessage(reauth.error)}</p>}
          <Button type="submit" fullWidth disabled={!value.trim()} isLoading={reauth.isPending}>
            Confirm
          </Button>
          {hasMfa ? (
            <button
              type="button"
              className="text-[12.5px] font-semibold text-brand-blue"
              onClick={() => {
                setUseRecovery((v) => !v);
                setValue("");
              }}
            >
              {useRecovery ? "Use your authenticator app instead" : "Use a recovery code"}
            </button>
          ) : (
            env.googleSignInClientId && (
              <div className="flex flex-col gap-2">
                <p className="text-center text-[12px] text-text-muted">Signed up with Google? Continue with the same account.</p>
                <GoogleAuthButton onCredential={(googleIdToken) => reauth.mutate({ googleIdToken })} disabled={reauth.isPending} />
              </div>
            )
          )}
        </form>
      )}
    </Modal>
  );
}
