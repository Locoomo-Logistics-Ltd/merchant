import { Suspense } from "react";
import { AcceptMerchantInviteScreen } from "@/modules/merchant/components/account/AcceptMerchantInviteScreen";

export default function MerchantAcceptInvitePage() {
  return (
    <Suspense fallback={null}>
      <AcceptMerchantInviteScreen />
    </Suspense>
  );
}
