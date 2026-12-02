"use client";

import { MerchantAuth } from "@/modules/merchant/components/shell/MerchantAuth";
import { MerchantShell } from "@/modules/merchant/components/shell/MerchantShell";

/** Signed-in merchant dashboard. `create` and `accept-invite` sit outside it: their visitor isn't a member yet. */
export default function MerchantDashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <MerchantAuth>
      <MerchantShell>{children}</MerchantShell>
    </MerchantAuth>
  );
}
