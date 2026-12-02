"use client";

import { MerchantAuth } from "@/modules/merchant/components/shell/MerchantAuth";
import { CreateBusinessScreen } from "@/modules/merchant/components/account/CreateBusinessScreen";

export default function CreateBusinessPage() {
  return (
    <MerchantAuth>
      <CreateBusinessScreen />
    </MerchantAuth>
  );
}
