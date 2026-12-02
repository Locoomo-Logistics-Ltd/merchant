"use client";

import { useState } from "react";
import Link from "next/link";
import { LogIn } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { ErrorAlert } from "@/components/ui/error-alert";
import { getFriendlyError, isApiError } from "@/core/api/errors";
import { ROUTES } from "@/core/config/constants";
import { useAuth } from "@/modules/auth/hooks/use-auth";
import { MfaCodeForm } from "@/modules/security/components/MfaCodeForm";
import { GoogleAuthButton } from "./GoogleAuthButton";
import { OnboardingLayout } from "./OnboardingLayout";
import { PasswordInput } from "./PasswordInput";

export function LoginScreen() {
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const canSubmit = !!email && !!password && !auth.isLoggingIn;

  if (auth.mfaChallenge) {
    return (
      <OnboardingLayout title="One more step" subtitle="Two-factor authentication keeps your account safe.">
        <MfaCodeForm
          mfaToken={auth.mfaChallenge.mfaToken}
          onSubmit={auth.verifyMfa}
          onCancel={auth.cancelMfa}
          isSubmitting={auth.isVerifyingMfa}
          error={auth.mfaError}
        />
      </OnboardingLayout>
    );
  }

  const googleNeedsSignUp = isApiError(auth.loginWithGoogleError) && auth.loginWithGoogleError.code === "CONSENT_REQUIRED";

  return (
    <OnboardingLayout title="Locoomo for merchants" subtitle="Create shipments, track every parcel and manage your wallet.">
      <div className="flex items-center gap-2 mb-1.5">
        <span className="w-9 h-9 rounded-[10px] bg-status-info-bg flex items-center justify-center shrink-0" aria-hidden="true">
          <LogIn size={17} className="text-brand-blue" />
        </span>
        <h1 className="font-display text-[22px] font-bold text-text-primary">Log in</h1>
      </div>
      <p className="text-[14px] text-text-secondary mb-6">Use your Locoomo account.</p>

      <div className="flex flex-col gap-3 mb-5">
        <GoogleAuthButton
          text="signin_with"
          disabled={auth.isLoggingInWithGoogle}
          onCredential={(idToken) => auth.loginWithGoogle({ idToken })}
        />
        {!!auth.loginWithGoogleError && <ErrorAlert {...getFriendlyError(auth.loginWithGoogleError)} />}
        {googleNeedsSignUp && (
          <p className="text-center text-[13px]">
            <Link href={ROUTES.createAccount} className="text-brand-blue font-semibold">Sign up with Google instead</Link>
          </p>
        )}
      </div>

      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit) auth.login({ email, password });
        }}
      >
        <Input label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordInput label="Password" autoComplete="current-password" value={password} onChange={setPassword} />
        <p className="text-end text-[13px]">
          <Link href={ROUTES.forgotPassword} className="text-brand-blue font-semibold">Forgot password</Link>
        </p>
        {isApiError(auth.mfaError) && auth.mfaError.code === "INVALID_MFA_CHALLENGE" && (
          <ErrorAlert {...getFriendlyError(auth.mfaError)} />
        )}
        {!!auth.loginError && <ErrorAlert {...getFriendlyError(auth.loginError)} />}
        <Button type="submit" fullWidth size="lg" disabled={!email || !password} isLoading={auth.isLoggingIn}>Log in</Button>
      </form>

      <p className="text-center text-[13px] text-text-secondary mt-5">
        Don&apos;t have an account?{" "}
        <Link href={ROUTES.createAccount} className="text-brand-blue font-semibold">Sign up</Link>
      </p>
    </OnboardingLayout>
  );
}
