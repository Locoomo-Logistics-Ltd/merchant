"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { ErrorAlert } from "@/components/ui/error-alert";
import { getFriendlyError } from "@/core/api/errors";
import { ROUTES } from "@/core/config/constants";
import { consumerAppLink } from "@/lib/consumer-app";
import { cn } from "@/lib/utils";
import { useAuth } from "@/modules/auth/hooks/use-auth";
import { MfaCodeForm } from "@/modules/security/components/MfaCodeForm";
import { GoogleAuthButton } from "./GoogleAuthButton";
import { OnboardingLayout } from "./OnboardingLayout";
import { PasswordInput } from "./PasswordInput";

function LegalLink({ path, children }: { path: string; children: React.ReactNode }) {
  const href = consumerAppLink(path);
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-brand-blue underline">{children}</a>
  ) : (
    <>{children}</>
  );
}

/** Red until met, then green. The icon changes too, so colour isn't the only signal. */
function PasswordCheck({ met, children }: { met: boolean; children: React.ReactNode }) {
  const Icon = met ? CheckCircle2 : XCircle;
  return (
    <li className={cn("flex items-center gap-1.5 text-[13px] font-semibold", met ? "text-status-success" : "text-status-danger")}>
      <Icon size={15} className="shrink-0" aria-hidden="true" />
      {children}
      <span className="sr-only">{met ? "(done)" : "(needed)"}</span>
    </li>
  );
}

/**
 * A merchant is an ordinary Locoomo account (role `consumer`); the
 * business is created after signing in.
 */
export function CreateAccountScreen() {
  const auth = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [consent, setConsent] = useState(false);

  // The API's rule is length only (12–128); composition rules would reject valid passwords.
  const longEnough = password.length >= 12 && password.length <= 128;
  const matches = password === confirmation;
  const ready = !!firstName.trim() && !!lastName.trim() && !!email.trim() && longEnough && matches && consent;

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

  return (
    <OnboardingLayout title="Locoomo for merchants" subtitle="Send parcels to your customers through Locoomo Pickup Stations.">
      <h1 className="font-display text-[22px] font-bold text-text-primary mb-1.5">Create your account</h1>
      <p className="text-[14px] text-text-secondary mb-6">
        Already use Locoomo? Log in with the same account.
      </p>

      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !auth.isRegistering) {
            auth.register({ firstName, lastName, email, password, passwordConfirmation: confirmation, consentAccepted: consent, role: "consumer" });
          }
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Input label="First name" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          <Input label="Last name" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
        </div>
        <Input label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordInput label="Password" autoComplete="new-password" value={password} onChange={setPassword} />
        <PasswordInput label="Confirm password" autoComplete="new-password" value={confirmation} onChange={setConfirmation} />
        {(password.length > 0 || confirmation.length > 0) && (
          <ul className="flex flex-col gap-1" aria-live="polite">
            <PasswordCheck met={longEnough}>
              {password.length > 128 ? "Use no more than 128 characters" : "At least 12 characters"}
            </PasswordCheck>
            <PasswordCheck met={confirmation.length > 0 && matches}>
              {confirmation.length > 0 && matches ? "Passwords match" : "Passwords don't match yet"}
            </PasswordCheck>
          </ul>
        )}
        <label className="flex items-center text-[13px] gap-3">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            I accept the <LegalLink path="/terms">Terms of Service</LegalLink> and{" "}
            <LegalLink path="/privacy">Privacy Policy</LegalLink>
          </span>
        </label>
        {!!auth.registerError && <ErrorAlert {...getFriendlyError(auth.registerError)} />}
        <Button type="submit" fullWidth size="lg" disabled={!ready} isLoading={auth.isRegistering}>Create account</Button>
      </form>

      <div className="flex flex-col gap-2 mt-5">
        <GoogleAuthButton
          text="signup_with"
          disabled={!consent || auth.isLoggingInWithGoogle}
          onCredential={(idToken) => {
            if (consent) auth.loginWithGoogle({ idToken, role: "consumer", consentAccepted: true });
          }}
        />
        {!consent && <p className="text-center text-[12px] text-text-muted">Accept the terms to sign up with Google.</p>}
        {!!auth.loginWithGoogleError && <ErrorAlert {...getFriendlyError(auth.loginWithGoogleError)} />}
      </div>

      <p className="text-center text-[13px] text-text-secondary mt-5">
        Already have an account?{" "}
        <Link href={ROUTES.login} className="text-brand-blue font-semibold">Log in</Link>
      </p>
    </OnboardingLayout>
  );
}
