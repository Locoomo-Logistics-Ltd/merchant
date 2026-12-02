"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, CopyButton, Input, Modal } from "@/components/ui";
import { ErrorAlert } from "@/components/ui/error-alert";
import { securityService } from "@/core/api/services/security.service";
import { authService } from "@/core/api/services/auth.service";
import { getFriendlyError, isApiError } from "@/core/api/errors";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { useAuthStore } from "@/store/auth.store";
import { useNotificationStore } from "@/store/notification.store";
import { formatDate, formatRelativeDateTime } from "@/lib/format";
import { describeDevice } from "@/modules/security/lib/user-agent";
import { RecoveryCodes } from "./RecoveryCodes";

/** Account security: two-factor authentication and signed-in devices (guide §4.2). The Locoomo app has its own copy for admins. */
export function SecurityScreen({ note }: { note?: string }) {
  return (
    <div className="px-4 md:px-6 py-5 max-w-[640px] mx-auto flex flex-col gap-4">
      <h1 className="font-display text-[22px] font-bold text-text-primary">Security</h1>
      <TwoFactorCard note={note} />
      <SessionsCard />
    </div>
  );
}

type Flow =
  | { step: "intro" }
  | { step: "scan"; secret: string; qrDataUrl: string }
  | { step: "confirm"; secret: string; qrDataUrl: string }
  | { step: "codes"; codes: string[] }
  | null;

function TwoFactorCard({ note }: { note?: string }) {
  const queryClient = useQueryClient();
  const notify = useNotificationStore((s) => s.showNotification);
  const status = useQuery({ queryKey: QUERY_KEYS.mfaStatus, queryFn: securityService.getMfaStatus });
  // The setup secret and recovery codes live in this state only.
  const [flow, setFlow] = useState<Flow>(null);
  const [code, setCode] = useState("");
  const [confirmingOff, setConfirmingOff] = useState(false);
  // Read once: render must stay pure.
  const [now] = useState(() => Date.now());

  const refresh = () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.mfaStatus });

  const setup = useMutation({
    mutationFn: securityService.setupTotp,
    gcTime: 0,
    onSuccess: (data) => setFlow({ step: "scan", secret: data.secret, qrDataUrl: data.qrDataUrl }),
  });
  const confirm = useMutation({
    mutationFn: (value: string) => securityService.confirmTotp(value),
    gcTime: 0,
    onSuccess: ({ recoveryCodes }) => {
      setFlow({ step: "codes", codes: recoveryCodes });
      refresh();
    },
    onError: (error) => {
      if (isApiError(error) && error.code === "MFA_SETUP_NOT_STARTED") setFlow({ step: "intro" });
    },
  });
  const regenerate = useMutation({
    mutationFn: securityService.regenerateRecoveryCodes,
    gcTime: 0,
    onSuccess: ({ recoveryCodes }) => {
      setFlow({ step: "codes", codes: recoveryCodes });
      refresh();
    },
  });
  const disable = useMutation({
    mutationFn: securityService.disableMfa,
    onSuccess: () => {
      setConfirmingOff(false);
      notify({ type: "success", title: "Two-factor authentication is off", message: "Your account is protected by your password only." });
      refresh();
    },
    onError: () => setConfirmingOff(false),
  });

  const closeFlow = () => {
    setFlow(null);
    setCode("");
    setup.reset();
    confirm.reset();
    regenerate.reset();
    // Admin routes refused for missing 2FA can load now.
    queryClient.invalidateQueries();
  };

  const actionError = setup.error ?? regenerate.error ?? disable.error;
  const data = status.data;
  const deadline = data?.enrollmentDeadline;
  const deadlinePassed = !!deadline && new Date(deadline).getTime() <= now;

  return (
    <Card padding="lg" className="flex flex-col gap-3">
      <h2 className="font-semibold text-[15px] text-text-primary">Two-factor authentication</h2>
      {status.isLoading && <p className="text-[13px] text-text-muted">Loading…</p>}
      {status.isError && <ErrorAlert {...getFriendlyError(status.error)} />}

      {data && !data.enabled && (
        <>
          {data.required ? (
            <p className="text-[13px] text-status-warning" role="status">
              Two-factor authentication is required for your account.
              {deadline &&
                (deadlinePassed
                  ? ` The deadline to set it up was ${formatDate(deadline)}. Admin features are locked until you do.`
                  : ` Set it up by ${formatDate(deadline)}.`)}
            </p>
          ) : (
            <p className="text-[13px] text-text-secondary">Two-factor authentication: <strong>Off</strong></p>
          )}
          <Button onClick={() => setFlow({ step: "intro" })}>{data.required ? "Set up now" : "Turn on"}</Button>
        </>
      )}

      {data?.enabled && (
        <>
          <p className="text-[13px] text-text-secondary">
            <Badge tone="success">On</Badge>
            {data.confirmedAt ? ` since ${formatDate(data.confirmedAt)}` : ""}
          </p>
          <p className={data.recoveryCodesRemaining <= 2 ? "text-[13px] text-status-warning" : "text-[13px] text-text-secondary"}>
            Recovery codes: {data.recoveryCodesRemaining} left
            {data.recoveryCodesRemaining <= 2 ? " — generate new ones soon." : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" isLoading={regenerate.isPending} onClick={() => regenerate.mutate()}>
              Generate new recovery codes
            </Button>
            {!data.required && (
              <Button size="sm" variant="ghost" onClick={() => setConfirmingOff(true)}>Turn off</Button>
            )}
          </div>
        </>
      )}

      {note && <p className="text-[12px] text-text-muted">{note}</p>}
      {actionError && <ErrorAlert {...getFriendlyError(actionError)} />}

      {confirmingOff && (
        <Modal title="Turn off two-factor authentication?" onClose={() => setConfirmingOff(false)}>
          <p className="text-[13px] text-text-secondary mb-4">Your account will only be protected by your password.</p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmingOff(false)}>Keep it on</Button>
            <Button variant="danger" isLoading={disable.isPending} onClick={() => disable.mutate()}>Turn off</Button>
          </div>
        </Modal>
      )}

      {flow && (
        <Modal
          title={flow.step === "codes" ? "Save your recovery codes" : "Turn on two-factor authentication"}
          onClose={closeFlow}
          dismissible={flow.step !== "codes"}
        >
          {flow.step === "intro" && (
            <div className="flex flex-col gap-4">
              <p className="text-[13px] text-text-secondary">
                Install an authenticator app first: Google Authenticator, Microsoft Authenticator, Authy or 1Password.
              </p>
              {setup.error && <ErrorAlert {...getFriendlyError(setup.error)} />}
              <Button fullWidth isLoading={setup.isPending} onClick={() => setup.mutate()}>Continue</Button>
            </div>
          )}
          {flow.step === "scan" && (
            <div className="flex flex-col gap-4 items-center">
              <p className="text-[13px] text-text-secondary">Scan this code with your authenticator app.</p>
              {/* A data: URL from the API; the image optimizer is disabled app-wide. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={flow.qrDataUrl} alt="QR code to add Locoomo to your authenticator app" className="w-48 h-48" />
              <details className="w-full text-[12.5px] text-text-secondary">
                <summary>Can&apos;t scan? Enter this key</summary>
                <p className="mt-2 font-mono break-all text-text-primary">{flow.secret.match(/.{1,4}/g)?.join(" ")}</p>
                <CopyButton value={flow.secret} label="Copy key" />
              </details>
              <Button fullWidth onClick={() => setFlow({ ...flow, step: "confirm" })}>Next</Button>
            </div>
          )}
          {flow.step === "confirm" && (
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                const value = code.replace(/\s/g, "");
                if (/^\d{6}$/.test(value)) confirm.mutate(value);
              }}
            >
              <Input label="6-digit code from the app" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
              {confirm.error && (
                <p className="text-[12.5px] text-status-danger" role="alert">
                  {isApiError(confirm.error) && confirm.error.code === "INVALID_MFA_CODE"
                    ? "That code didn't work. Make sure your phone's time is set automatically, then try the newest code."
                    : confirm.error.message}
                </p>
              )}
              <Button type="submit" fullWidth disabled={!/^\d{6}$/.test(code.replace(/\s/g, ""))} isLoading={confirm.isPending}>
                Turn on
              </Button>
              <button type="button" className="text-[12.5px] text-text-secondary" onClick={() => setFlow({ ...flow, step: "scan" })}>
                Back to the QR code
              </button>
            </form>
          )}
          {flow.step === "codes" && <RecoveryCodes codes={flow.codes} onDone={closeFlow} />}
        </Modal>
      )}
    </Card>
  );
}

function SessionsCard() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const notify = useNotificationStore((s) => s.showNotification);
  const setSession = useAuthStore((s) => s.setSession);
  const sessions = useQuery({ queryKey: QUERY_KEYS.deviceSessions, queryFn: securityService.listSessions });

  const revoke = useMutation({
    mutationFn: async ({ id, current }: { id: string; current: boolean }) => {
      // Signing out this device is an ordinary logout.
      if (current) await authService.logout();
      else await securityService.revokeSession(id);
      return current;
    },
    onSuccess: (wasCurrent) => {
      if (!wasCurrent) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.deviceSessions });
        return;
      }
      setSession(null);
      queryClient.clear();
      router.push(ROUTES.login);
    },
  });
  const revokeOthers = useMutation({
    mutationFn: securityService.revokeOtherSessions,
    onSuccess: ({ revoked }) => {
      notify({ type: "success", title: "Signed out", message: `Signed out of ${revoked} other devices.` });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.deviceSessions });
    },
  });

  const error = sessions.error ?? revoke.error ?? revokeOthers.error;

  return (
    <Card padding="lg" className="flex flex-col gap-3">
      <h2 className="font-semibold text-[15px] text-text-primary">Where you&apos;re signed in</h2>
      {sessions.isLoading && <p className="text-[13px] text-text-muted">Loading…</p>}
      {error && <ErrorAlert {...getFriendlyError(error)} />}
      <ul className="flex flex-col divide-y divide-border-default">
        {sessions.data?.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-text-primary truncate">
                {describeDevice(item.userAgent)} {item.current && <Badge tone="info">This device</Badge>}
              </p>
              <p className="text-[12px] text-text-muted truncate">
                {item.ip ? `${item.ip} · ` : ""}Active {formatRelativeDateTime(item.lastActiveAt)}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              isLoading={revoke.isPending && revoke.variables?.id === item.id}
              onClick={() => revoke.mutate({ id: item.id, current: item.current })}
            >
              Sign out
            </Button>
          </li>
        ))}
      </ul>
      {(sessions.data?.length ?? 0) > 1 && (
        <Button variant="ghost" size="sm" isLoading={revokeOthers.isPending} onClick={() => revokeOthers.mutate()}>
          Sign out of all other devices
        </Button>
      )}
    </Card>
  );
}
