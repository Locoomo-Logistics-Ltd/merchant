"use client";

import { createContext, useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import { merchantAccountService } from "@/core/api/services/merchant-account.service";
import { QUERY_KEYS } from "@/core/config/constants";
import type { MerchantOverview, MerchantPermission, Mode } from "@/core/types";

/** `GET /merchant/account`. Account writes that return the overview replace this cache entry. */
export function useMerchantOverview(enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.merchantOverview,
    queryFn: merchantAccountService.getOverview,
    retry: false,
    enabled,
  });
}

export interface MerchantContextValue {
  overview: MerchantOverview;
  /** The mode in effect — include it in every mode-scoped query key and service call. */
  mode: Mode;
  /** Gate controls on permissions, not role names (guide §5.3). The server enforces them regardless. */
  can: (permission: MerchantPermission) => boolean;
}

export const MerchantContext = createContext<MerchantContextValue | null>(null);

export function useMerchant(): MerchantContextValue {
  const value = useContext(MerchantContext);
  if (!value) throw new Error("useMerchant must be used inside MerchantShell");
  return value;
}
