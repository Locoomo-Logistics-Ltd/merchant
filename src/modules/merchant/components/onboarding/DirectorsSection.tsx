"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input, Select } from "@/components/ui";
import { merchantAccountService } from "@/core/api/services/merchant-account.service";
import { QUERY_KEYS } from "@/core/config/constants";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { directorSchema, type DirectorFormValues } from "@/modules/merchant/schemas/account.schema";
import { ID_TYPE_LABELS } from "@/modules/merchant/lib/labels";
import { uploadPrivateFile } from "@/modules/merchant/lib/upload";
import { fieldErrorMap } from "@/modules/merchant/lib/errors";
import { FileInput } from "@/modules/merchant/components/shared/FileInput";
import { MerchantError } from "@/modules/merchant/components/shared/ui";

export function DirectorsSection({ editable }: { editable: boolean }) {
  const { overview } = useMerchant();
  const isBusiness = overview.merchant.type === "business";
  const limit = isBusiness ? 10 : 1;
  const [file, setFile] = useState<File | null>(null);
  const [fileMissing, setFileMissing] = useState(false);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<DirectorFormValues>({
    resolver: zodResolver(directorSchema),
    defaultValues: { fullName: "", idType: "nin", idNumber: "" },
  });

  const add = useMerchantAction({
    mutationFn: async ({ values, document }: { values: DirectorFormValues; document: File }) => {
      const idDocumentPublicId = await uploadPrivateFile(merchantAccountService.getUploadSignature, document);
      return merchantAccountService.addDirector({ ...values, idDocumentPublicId });
    },
    // Holds the full ID number; don't leave it in the mutation cache.
    sensitive: true,
    invalidate: [QUERY_KEYS.merchantOverview],
    success: "ID added.",
    onSuccess: () => {
      reset();
      setFile(null);
    },
  });
  const remove = useMerchantAction({
    mutationFn: merchantAccountService.removeDirector,
    invalidate: [QUERY_KEYS.merchantOverview],
    success: "ID removed.",
  });
  const serverErrors = fieldErrorMap(add.error);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[12.5px] text-text-secondary">
        {isBusiness ? "Add at least one director's government ID." : "Your ID: must match the name you sell under."}
      </p>
      <ul className="flex flex-col gap-2">
        {overview.directors.map((director) => (
          <li key={director.id} className="flex items-center justify-between gap-3 rounded-[10px] bg-bg-subtle px-3 py-2">
            <span className="text-[13px] text-text-primary">
              <strong>{director.fullName}</strong> · {ID_TYPE_LABELS[director.idType] ?? director.idType} •••• {director.idNumberLast4}
            </span>
            {editable && (
              <Button size="sm" variant="ghost" isLoading={remove.isPending && remove.variables === director.id} onClick={() => remove.mutate(director.id)}>
                Remove
              </Button>
            )}
          </li>
        ))}
      </ul>
      <MerchantError error={remove.error} />

      {editable && overview.directors.length < limit && (
        <form
          noValidate
          className="flex flex-col gap-3"
          onSubmit={handleSubmit((values) => {
            setFileMissing(!file);
            if (file) add.mutate({ values, document: file });
          })}
        >
          <Input label="Full name (as on the ID)" error={errors.fullName?.message ?? serverErrors.fullName} {...register("fullName")} />
          <Select label="ID type" {...register("idType")}>
            {Object.entries(ID_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
          <Input label="ID number" autoComplete="off" error={errors.idNumber?.message ?? serverErrors.idNumber} {...register("idNumber")} />
          <FileInput label={file ? `Photo of the ID: ${file.name}` : "Photo of the ID"} onFiles={([picked]) => { setFile(picked); setFileMissing(false); }} />
          {fileMissing && <p className="text-[12px] text-status-danger" role="alert">Choose a photo of the ID.</p>}
          <MerchantError error={add.error} />
          <Button type="submit" variant="outline" isLoading={add.isPending}>Add ID</Button>
        </form>
      )}
    </div>
  );
}
