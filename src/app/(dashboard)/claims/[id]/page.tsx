"use client";

import { useParams } from "next/navigation";
import { ClaimDetailScreen } from "@/modules/merchant/components/logistics/ClaimScreens";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <ClaimDetailScreen id={id} />;
}
