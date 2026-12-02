"use client";

import { useCallback, useEffect, useState } from "react";
import { setReauthHandler } from "@/core/api/client";
import { ReauthDialog } from "./ReauthDialog";

interface Pending {
  resolve: () => void;
  reject: () => void;
}

/** Mounted once inside `QueryProvider`: shows "Confirm it's you" when the API answers `REAUTH_REQUIRED`. */
export function SecurityHost() {
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(() => {
    setReauthHandler(
      () => new Promise<void>((resolve, reject) => setPending({ resolve, reject: () => reject(new Error("cancelled")) }))
    );
    return () => setReauthHandler(null);
  }, []);

  const finish = useCallback(
    (confirmed: boolean) => {
      if (confirmed) pending?.resolve();
      else pending?.reject();
      setPending(null);
    },
    [pending]
  );

  return pending ? <ReauthDialog onDone={finish} /> : null;
}
