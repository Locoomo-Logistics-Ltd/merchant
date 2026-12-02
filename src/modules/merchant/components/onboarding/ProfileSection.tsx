"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Input, Select } from "@/components/ui";
import { merchantAccountService } from "@/core/api/services/merchant-account.service";
import { QUERY_KEYS } from "@/core/config/constants";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { profileSchema, type ProfileFormValues } from "@/modules/merchant/schemas/account.schema";
import { VOLUME_LABELS } from "@/modules/merchant/lib/labels";
import { fieldErrorMap } from "@/modules/merchant/lib/errors";
import { MerchantError } from "@/modules/merchant/components/shared/ui";
import type { ProfileUpdatePayload } from "@/core/types";

export function ProfileSection({ editable }: { editable: boolean }) {
  const { overview } = useMerchant();
  const queryClient = useQueryClient();
  const merchant = overview.merchant;
  // Names and the CAC number are locked once approved.
  const locked = merchant.status === "approved";
  const isBusiness = merchant.type === "business";

  const { register, handleSubmit, reset, formState: { errors, dirtyFields, isDirty } } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      tradingName: merchant.tradingName,
      legalName: merchant.legalName ?? "",
      category: merchant.category ?? "",
      storeUrl: merchant.storeUrl ?? "",
      expectedMonthlyVolume: merchant.expectedMonthlyVolume ?? "",
      contactEmail: merchant.contactEmail ?? "",
      contactPhone: merchant.contactPhone ?? "",
      line1: merchant.address?.line1 ?? "",
      line2: merchant.address?.line2 ?? "",
      city: merchant.address?.city ?? "",
      state: merchant.address?.state ?? "",
      cacNumber: merchant.cacNumber ?? "",
    },
  });

  const save = useMerchantAction({
    mutationFn: merchantAccountService.updateProfile,
    success: "Profile saved.",
    onSuccess: (next, sent) => {
      queryClient.setQueryData(QUERY_KEYS.merchantOverview, next);
      reset(undefined, { keepValues: true });
      void sent;
    },
  });
  const serverErrors = fieldErrorMap(save.error);
  const errorFor = (name: keyof ProfileFormValues, path: string = name) => errors[name]?.message ?? serverErrors[path];

  // Send only what changed (guide §7.2).
  const submit = (v: ProfileFormValues) => {
    const payload: Record<string, unknown> = {};
    const simple = ["tradingName", "legalName", "category", "storeUrl", "expectedMonthlyVolume", "contactEmail", "contactPhone", "cacNumber"] as const;
    for (const key of simple) {
      if (dirtyFields[key] && v[key]) payload[key] = key === "cacNumber" ? v[key].replace(/\s/g, "").toUpperCase() : v[key];
    }
    if ((dirtyFields.line1 || dirtyFields.line2 || dirtyFields.city || dirtyFields.state) && v.line1) {
      payload.address = {
        line1: v.line1,
        ...(v.line2 ? { line2: v.line2 } : {}),
        ...(v.city ? { city: v.city } : {}),
        ...(v.state ? { state: v.state } : {}),
      };
    }
    if (Object.keys(payload).length) save.mutate(payload as ProfileUpdatePayload);
  };

  const lockedHint = locked ? "Contact your account manager to change this." : undefined;

  return (
    <form onSubmit={handleSubmit(submit)} noValidate>
      <fieldset disabled={!editable} className="flex flex-col gap-3">
        <Input label="Trading name (what buyers see)" disabled={locked} hint={lockedHint} error={errorFor("tradingName")} {...register("tradingName")} />
        <Input label={isBusiness ? "Registered name (as on your CAC certificate)" : "Your full name (as on your ID)"} disabled={locked} hint={lockedHint} error={errorFor("legalName")} {...register("legalName")} />
        {isBusiness && <Input label="RC / BN number" placeholder="RC1234567" disabled={locked} hint={lockedHint} error={errorFor("cacNumber")} {...register("cacNumber")} />}
        <Input label="What do you sell?" placeholder="fashion, electronics, beauty, home, food…" error={errorFor("category")} {...register("category")} />
        <Input label="Online store or social page" type="url" placeholder="https://" error={errorFor("storeUrl")} {...register("storeUrl")} />
        <Select label="Parcels per month" error={errorFor("expectedMonthlyVolume")} {...register("expectedMonthlyVolume")}>
          <option value="">Choose…</option>
          {Object.entries(VOLUME_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>
        <Input label="Contact email" type="email" error={errorFor("contactEmail")} {...register("contactEmail")} />
        <Input label="Contact phone" type="tel" error={errorFor("contactPhone")} {...register("contactPhone")} />
        <Input label="Business address" error={errorFor("line1", "address.line1")} {...register("line1")} />
        <Input label="Address line 2 (optional)" error={errorFor("line2", "address.line2")} {...register("line2")} />
        <div className="grid grid-cols-2 gap-3">
          <Input label="City" error={errorFor("city", "address.city")} {...register("city")} />
          <Input label="State" error={errorFor("state", "address.state")} {...register("state")} />
        </div>
        <MerchantError error={save.error} />
        {editable && <Button type="submit" disabled={!isDirty} isLoading={save.isPending}>Save profile</Button>}
      </fieldset>
    </form>
  );
}
