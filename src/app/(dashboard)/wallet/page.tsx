import { Suspense } from "react";
import { WalletScreen } from "@/modules/merchant/components/wallet/WalletScreen";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <WalletScreen />
    </Suspense>
  );
}
