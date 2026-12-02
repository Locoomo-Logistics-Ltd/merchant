"use client";

import { useEffect, useRef } from "react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { Button } from "@/components/ui";
import { useAuth } from "@/modules/auth/hooks/use-auth";
import { useAuthStore } from "@/store/auth.store";
import { rememberPostAuthRedirect } from "@/modules/auth/lib/post-auth-redirect";

/**
 * Merchants are ordinary accounts, so any non-admin role gets in.
 * Membership is checked by `MerchantShell`. A signed-out visitor is sent
 * to log in and brought back to this URL afterwards.
 */
export function MerchantAuth({ children }: { children: React.ReactNode }) {
  const session = useAuthStore((s) => s.session);
  const isInitializing = useAuthStore((s) => s.isInitializing);
  const { logout } = useAuth();
  // Only a visitor who arrived signed out is brought back — not one who just logged out.
  const hadSession = useRef(false);

  useEffect(() => {
    if (isInitializing) return;
    if (session) hadSession.current = true;
    else if (!hadSession.current) {
      rememberPostAuthRedirect(window.location.pathname + window.location.search);
    }
  }, [isInitializing, session]);

  if (!isInitializing && session?.user.role === "admin") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center bg-bg-canvas">
        <p className="text-[14px] text-text-secondary">Use a non-admin account for the merchant dashboard.</p>
        <Button onClick={() => logout()}>Log out</Button>
      </div>
    );
  }

  return (
    <AuthGuard allowedRoles={["consumer", "node_operator", "node_staff", "rider"]}>{children}</AuthGuard>
  );
}
