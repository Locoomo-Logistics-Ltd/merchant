"use client";

import { useState } from "react";
import { Button, Input } from "@/components/ui";
import { ErrorAlert } from "@/components/ui/error-alert";
import { getFriendlyError } from "@/core/api/errors";
import type { MfaVerifyPayload } from "@/core/types";

interface MfaCodeFormProps {
  mfaToken: string;
  onSubmit: (payload: MfaVerifyPayload) => void;
  onCancel: () => void;
  isSubmitting: boolean;
  error: unknown;
}

/** "Enter your code" — the second step of a 2FA sign-in (authenticator code or a recovery code). */
export function MfaCodeForm({ mfaToken, onSubmit, onCancel, isSubmitting, error }: MfaCodeFormProps) {
  const [useRecovery, setUseRecovery] = useState(false);
  const [value, setValue] = useState("");

  const cleaned = useRecovery ? value.trim() : value.replace(/\s/g, "");
  const canSubmit = useRecovery ? cleaned.length >= 8 : /^\d{6}$/.test(cleaned);

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!canSubmit || isSubmitting) return;
        onSubmit(useRecovery ? { mfaToken, recoveryCode: cleaned } : { mfaToken, code: cleaned });
      }}
    >
      <div>
        <h1 className="font-display text-[22px] font-bold text-text-primary">Two-factor authentication</h1>
        <p className="text-[14px] text-text-secondary mt-1">
          {useRecovery
            ? "Enter one of the recovery codes you saved."
            : "Enter the 6-digit code from your authenticator app."}
        </p>
      </div>

      <Input
        key={useRecovery ? "recovery" : "totp"}
        label={useRecovery ? "Recovery code" : "6-digit code"}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        inputMode={useRecovery ? "text" : "numeric"}
        autoComplete={useRecovery ? "off" : "one-time-code"}
        placeholder={useRecovery ? "abcde-fghij" : "123456"}
        autoCapitalize="none"
        spellCheck={false}
        autoFocus
        className="font-mono tracking-widest"
      />

      {!!error && <ErrorAlert {...getFriendlyError(error)} />}

      <Button type="submit" size="lg" fullWidth disabled={!canSubmit} isLoading={isSubmitting}>
        Verify
      </Button>

      <button
        type="button"
        className="text-[13px] font-semibold text-brand-blue"
        onClick={() => {
          setUseRecovery((v) => !v);
          setValue("");
        }}
      >
        {useRecovery ? "Use your authenticator app instead" : "Lost your phone? Use a recovery code"}
      </button>
      <button type="button" className="text-[13px] text-text-secondary" onClick={onCancel}>
        Back to log in
      </button>
    </form>
  );
}
