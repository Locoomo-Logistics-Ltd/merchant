"use client";

import { useParams } from "next/navigation";
import { ShipmentDetailScreen } from "@/modules/merchant/components/shipments/ShipmentDetailScreen";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <ShipmentDetailScreen id={id} />;
}
