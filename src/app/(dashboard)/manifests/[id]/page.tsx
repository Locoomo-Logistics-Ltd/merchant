"use client";

import { useParams } from "next/navigation";
import { ManifestDetailScreen } from "@/modules/merchant/components/logistics/ManifestScreens";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <ManifestDetailScreen id={id} />;
}
