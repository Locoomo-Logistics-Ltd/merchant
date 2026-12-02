"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authService } from "@/core/api/services/auth.service";
import { getErrorMessage, isApiError } from "@/core/api/errors";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { takePostAuthRedirect } from "@/modules/auth/lib/post-auth-redirect";
import { useAuthStore } from "@/store/auth.store";
import { useNotificationStore } from "@/store/notification.store";
import { isMfaChallenge } from "@/core/types";
import type {
  AuthSession, GoogleAuthPayload, LoginConsumerPayload, MfaChallenge, MfaVerifyPayload,
  PasswordResetRequestPayload, RegisterConsumerPayload,
} from "@/core/types";

export function useAuth() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);
  const notify = useNotificationStore((s) => s.showNotification);

  // With 2FA on, sign-in answers a challenge first. `mfaToken` stays in component state only.
  const [mfaChallenge, setMfaChallenge] = useState<MfaChallenge | null>(null);

  const finishSignIn = (session: AuthSession) => {
    setMfaChallenge(null);
    // Nothing cached for a previous account may survive into this one.
    queryClient.clear();
    setSession(session);
    queryClient.setQueryData(QUERY_KEYS.session, session);
    notify({ type: "success", title: `Welcome, ${session.user.firstName}!`, message: "You're signed in." });
    router.push(takePostAuthRedirect() ?? ROUTES.merchantHome);
  };

  const onSignInResult = (result: AuthSession | MfaChallenge) => {
    if (isMfaChallenge(result)) setMfaChallenge(result);
    else finishSignIn(result);
  };
  const onSignInError = (title: string) => (error: unknown) =>
    notify({ type: "error", title, message: getErrorMessage(error) });

  const login = useMutation({
    mutationFn: (payload: LoginConsumerPayload) => authService.login(payload),
    onSuccess: onSignInResult,
    onError: onSignInError("Login failed"),
  });
  const google = useMutation({
    mutationFn: (payload: GoogleAuthPayload) => authService.loginWithGoogle(payload),
    onSuccess: onSignInResult,
    onError: onSignInError("Google sign-in failed"),
  });
  const verifyMfa = useMutation({
    mutationFn: (payload: MfaVerifyPayload) => authService.verifyMfa(payload),
    onSuccess: finishSignIn,
    onError: (error) => {
      // Expired or used up: only the password step can start a new one.
      if (isApiError(error) && error.code === "INVALID_MFA_CHALLENGE") setMfaChallenge(null);
    },
  });
  const register = useMutation({
    mutationFn: (payload: RegisterConsumerPayload) => authService.register(payload),
    onSuccess: () => {
      notify({ type: "success", title: "Account created", message: "Check your email to verify it, then log in." });
      router.push(ROUTES.login);
    },
  });
  const requestPasswordReset = useMutation({
    mutationFn: (payload: PasswordResetRequestPayload) => authService.requestPasswordReset(payload),
  });
  const logout = useMutation({
    mutationFn: () => authService.logout(),
    onSuccess: () => {
      setSession(null);
      // Drop every cached screen so the next person on this device sees none of it.
      queryClient.clear();
      queryClient.setQueryData(QUERY_KEYS.session, null);
      router.push(ROUTES.login);
    },
  });

  return {
    login: login.mutate,
    isLoggingIn: login.isPending,
    loginError: login.error,

    loginWithGoogle: google.mutate,
    isLoggingInWithGoogle: google.isPending,
    loginWithGoogleError: google.error,

    mfaChallenge,
    verifyMfa: verifyMfa.mutate,
    isVerifyingMfa: verifyMfa.isPending,
    mfaError: verifyMfa.error,
    cancelMfa: () => {
      setMfaChallenge(null);
      verifyMfa.reset();
    },

    register: register.mutate,
    isRegistering: register.isPending,
    registerError: register.error,

    requestPasswordReset: requestPasswordReset.mutate,
    isRequestingReset: requestPasswordReset.isPending,
    requestResetError: requestPasswordReset.error,
    isResetRequested: requestPasswordReset.isSuccess,

    logout: logout.mutate,
    isLoggingOut: logout.isPending,
  };
}
