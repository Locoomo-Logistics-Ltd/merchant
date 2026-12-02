"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Input } from "@/components/ui";
import { ErrorAlert } from "@/components/ui/error-alert";
import { getFriendlyError } from "@/core/api/errors";
import { ROUTES } from "@/core/config/constants";
import { useAuth } from "@/modules/auth/hooks/use-auth";
import { OnboardingLayout } from "./OnboardingLayout";

export function ForgotPasswordScreen() {
  const auth = useAuth();
  const [email, setEmail] = useState("");

  return (
    <OnboardingLayout title="Locoomo for merchants" subtitle="Reset your password to get back in.">
      <h1 className="font-display text-[22px] font-bold text-text-primary mb-1.5">
        {auth.isResetRequested ? "Check your email" : "Reset password"}
      </h1>
      {auth.isResetRequested ? (
        <p className="text-[14px] text-text-secondary mb-6">
          If <strong>{email}</strong> is registered, we&apos;ve sent a reset link. After choosing a new password, come back
          here to log in.
        </p>
      ) : (
        <form
          className="flex flex-col gap-4 mt-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (email && !auth.isRequestingReset) auth.requestPasswordReset({ email });
          }}
        >
          <Input label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          {!!auth.requestResetError && <ErrorAlert {...getFriendlyError(auth.requestResetError)} />}
          <Button type="submit" fullWidth size="lg" disabled={!email} isLoading={auth.isRequestingReset}>Send reset link</Button>
        </form>
      )}
      <p className="text-center text-[13px] mt-5">
        <Link href={ROUTES.login} className="text-brand-blue font-semibold">Back to log in</Link>
      </p>
    </OnboardingLayout>
  );
}
