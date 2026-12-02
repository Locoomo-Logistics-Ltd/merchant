"use client";

import { merchantAccountService } from "@/core/api/services/merchant-account.service";
import { QUERY_KEYS } from "@/core/config/constants";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { uploadPrivateFile } from "@/modules/merchant/lib/upload";
import { formatDateTime } from "@/modules/merchant/lib/format";
import { FileInput } from "@/modules/merchant/components/shared/FileInput";
import { MerchantError } from "@/modules/merchant/components/shared/ui";
import type { DocumentKind } from "@/core/types";

const KINDS: { kind: DocumentKind; label: string }[] = [
  { kind: "cac_certificate", label: "CAC certificate" },
  { kind: "cac_status_report", label: "CAC status report (optional)" },
  { kind: "proof_of_address", label: "Proof of address (optional)" },
];

export function DocumentsSection({ editable }: { editable: boolean }) {
  const { overview } = useMerchant();
  const attach = useMerchantAction({
    mutationFn: async ({ kind, file }: { kind: DocumentKind; file: File }) => {
      const publicId = await uploadPrivateFile(merchantAccountService.getUploadSignature, file);
      return merchantAccountService.setDocument(kind, publicId);
    },
    invalidate: [QUERY_KEYS.merchantOverview],
    success: "Document uploaded.",
  });

  return (
    <div className="flex flex-col gap-4">
      {KINDS.map(({ kind, label }) => {
        const uploaded = overview.documents.find((doc) => doc.kind === kind);
        const busy = attach.isPending && attach.variables?.kind === kind;
        return (
          <div key={kind} className="flex flex-col gap-1">
            {uploaded && <p className="text-[12.5px] text-status-success">{label} · uploaded {formatDateTime(uploaded.uploadedAt)}</p>}
            {editable && (
              <FileInput
                label={busy ? "Uploading… this can take a while on a slow connection" : uploaded ? `Replace: ${label}` : label}
                disabled={attach.isPending}
                onFiles={([file]) => attach.mutate({ kind, file })}
              />
            )}
          </div>
        );
      })}
      <MerchantError error={attach.error} />
      <p className="text-[12px] text-text-muted">Documents are stored privately. You can&apos;t view or download them here.</p>
    </div>
  );
}
