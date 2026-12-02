"use client";

import { useId, useState } from "react";
import { UPLOAD_ACCEPT, checkUploadFile } from "@/modules/merchant/lib/upload";

/** A file field that refuses wrong types and sizes before anything is uploaded. */
export function FileInput({
  label, multiple, disabled, onFiles,
}: {
  label: string;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
}) {
  const id = useId();
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[13px] font-medium text-text-secondary">{label}</label>
      <input
        id={id}
        type="file"
        accept={UPLOAD_ACCEPT}
        multiple={multiple}
        disabled={disabled}
        className="text-[12.5px] text-text-secondary file:mr-3 file:rounded-[8px] file:border file:border-border-strong file:bg-bg-card file:px-3 file:py-1.5 file:text-[12.5px] file:font-semibold"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          const bad = files.map(checkUploadFile).find(Boolean) ?? null;
          setProblem(bad);
          if (!bad && files.length) onFiles(files);
        }}
      />
      <p className="text-[11.5px] text-text-muted">JPG, PNG or PDF, up to 10 MB.</p>
      {problem && <p className="text-[12px] text-status-danger" role="alert">{problem}</p>}
    </div>
  );
}
