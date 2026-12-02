import type { ChecklistItem, MerchantType, SectionKey } from "@/core/types";

export function stepTitle(key: SectionKey, type: MerchantType): string {
  const titles: Record<SectionKey, string> = {
    profile: "Business profile",
    business_registration: "CAC registration",
    directors: type === "business" ? "Directors' ID" : "Your ID",
    bank_account: "Settlement bank account",
    terms: "Terms",
  };
  return titles[key];
}

export function stepHint(key: SectionKey, type: MerchantType): string {
  const hints: Record<SectionKey, string> = {
    profile: "Your business name, contact details and address. Fill in the form, then save.",
    business_registration: "Your RC / BN number goes in Business profile. Upload your CAC certificate here.",
    directors: type === "business" ? "Add at least one director's government ID." : "Add your government ID.",
    bank_account: "Choose your bank, enter the account number, then save.",
    terms: "Read and accept the terms.",
  };
  return hints[key];
}

/** Done means filled in and not sent back by the reviewer. */
export const isStepDone = (item: ChecklistItem) => item.complete && item.review?.decision !== "rejected";

/** What to work on next: anything sent back first, then the first unfinished step in the server's order. */
export const nextStep = (items: ChecklistItem[]) =>
  items.find((item) => item.review?.decision === "rejected") ?? items.find((item) => !isStepDone(item));
