"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Input, Select } from "@/components/ui";
import { merchantAccountService } from "@/core/api/services/merchant-account.service";
import { QUERY_KEYS } from "@/core/config/constants";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { MerchantError } from "@/modules/merchant/components/shared/ui";

/** Saving needs step-up; the client's `REAUTH_REQUIRED` handling opens the dialog. */
export function BankSection({ editable }: { editable: boolean }) {
  const { overview } = useMerchant();
  const current = overview.bankAccount;
  const [search, setSearch] = useState("");
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");

  const banks = useQuery({ queryKey: QUERY_KEYS.merchantBanks, queryFn: merchantAccountService.getBanks, staleTime: Infinity, enabled: editable });
  const save = useMerchantAction({
    mutationFn: merchantAccountService.setBankAccount,
    invalidate: [QUERY_KEYS.merchantOverview],
    success: (account) => `Verified. Paid to: ${account.accountName}`,
    onSuccess: () => setAccountNumber(""),
  });

  const matches = (banks.data ?? []).filter((bank) => bank.name.toLowerCase().includes(search.trim().toLowerCase()));
  const bank = banks.data?.find((item) => item.code === bankCode);
  const ready = !!bank && /^\d{10}$/.test(accountNumber);

  return (
    <div className="flex flex-col gap-3">
      {current && (
        <p className="rounded-[10px] bg-bg-subtle px-3 py-2 text-[13px] text-text-primary">
          Paid to: <strong>{current.accountName}</strong> · {current.bankName} •••• {current.accountNumberLast4}
        </p>
      )}
      {editable && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (ready && !save.isPending) save.mutate({ bankCode: bank.code, bankName: bank.name, accountNumber });
          }}
        >
          <p className="text-[12px] text-text-muted">
            {overview.merchant.type === "business" ? "Use an account in your business's name." : "Use an account in your name."}
          </p>
          <Input label="Search banks" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Select label="Bank" value={bankCode} onChange={(e) => setBankCode(e.target.value)} disabled={banks.isLoading}>
            <option value="">{banks.isLoading ? "Loading banks…" : "Choose a bank"}</option>
            {bank && !matches.includes(bank) && <option value={bank.code}>{bank.name}</option>}
            {matches.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
          </Select>
          <MerchantError error={banks.error} />
          <Input label="Account number (10 digits)" inputMode="numeric" maxLength={10} value={accountNumber} onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))} />
          <MerchantError error={save.error} />
          <Button type="submit" variant="outline" disabled={!ready} isLoading={save.isPending}>
            {current ? "Replace bank account" : "Verify and save"}
          </Button>
        </form>
      )}
    </div>
  );
}
