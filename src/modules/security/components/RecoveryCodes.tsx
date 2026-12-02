"use client";

import { useState } from "react";
import { Button, CopyButton } from "@/components/ui";
import { saveBlob } from "@/lib/download";

/** Recovery codes can never be shown again, so "Done" waits for an explicit acknowledgement. */
export function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [saved, setSaved] = useState(false);
  const text = codes.join("\n");

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[13px] text-text-secondary">
        Each code signs you in once if you lose your phone. <strong>They can never be shown again.</strong>
      </p>
      <ul className="grid grid-cols-2 gap-2 rounded-[12px] bg-bg-subtle p-3 font-mono text-[13px] text-text-primary">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-4">
        <CopyButton value={text} label="Copy" />
        <button
          type="button"
          className="text-[12px] font-semibold text-brand-blue"
          onClick={() => saveBlob(new Blob([text], { type: "text/plain" }), "locoomo-recovery-codes.txt")}
        >
          Download .txt
        </button>
        <button type="button" className="text-[12px] font-semibold text-brand-blue" onClick={() => window.print()}>
          Print
        </button>
      </div>
      <label className="flex items-center gap-2 text-[13px] text-text-primary">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
        I&apos;ve saved these somewhere safe
      </label>
      <Button fullWidth disabled={!saved} onClick={onDone}>Done</Button>
    </div>
  );
}
