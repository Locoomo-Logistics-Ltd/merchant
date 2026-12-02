import { Suspense } from "react";
import { NewClaimScreen } from "@/modules/merchant/components/logistics/ClaimScreens";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <NewClaimScreen />
    </Suspense>
  );
}
