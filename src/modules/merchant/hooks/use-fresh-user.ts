"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { usersService } from "@/core/api/services/users.service";
import { persistSession } from "@/core/api/session-storage";
import { useAuthStore } from "@/store/auth.store";

/**
 * The stored session can predate email verification, so re-read `GET
 * /users/me` and update it. Without this the verify-email banner would
 * stay until the next login.
 */
export function useFreshUser() {
  const setSession = useAuthStore((s) => s.setSession);
  const userId = useAuthStore((s) => s.session?.user.id);
  const me = useQuery({ queryKey: ["users", "me", userId], queryFn: usersService.getMe, enabled: !!userId, retry: false });

  useEffect(() => {
    if (!me.data) return;
    const current = useAuthStore.getState().session;
    if (!current || current.user.id !== me.data.id) return;
    if (JSON.stringify(current.user) === JSON.stringify(me.data)) return;
    const session = { user: me.data };
    setSession(session);
    persistSession(session);
  }, [me.data, setSession]);
}
