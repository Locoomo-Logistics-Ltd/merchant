"use client";

import { useParams } from "next/navigation";
import { ReturnBatchScreen } from "@/modules/merchant/components/logistics/ReturnScreens";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <ReturnBatchScreen id={id} />;
}
