import { z } from "zod";

const optional = (schema: z.ZodString) => z.union([z.literal(""), schema]);

export const STORE_URL_MESSAGE = "Enter your full store or social page link, for example https://yourshop.com";

/** The server also wants a real domain ending: `https://myshop` is refused there, so refuse it here. */
const WEB_ADDRESS = /^https?:\/\/(?:[^\s/?#@:.]+\.)+(?:[a-z]{2,}|xn--[a-z0-9-]+)(?::\d+)?(?:[/?#]\S*)?$/i;

/** `PATCH /merchant/account/profile` (guide §7.2). Every field is optional; blanks aren't sent. */
export const profileSchema = z
  .object({
    tradingName: z.string().trim().min(2, "2–120 characters").max(120, "2–120 characters"),
    legalName: optional(z.string().trim().min(2, "2–200 characters").max(200, "2–200 characters")),
    category: optional(z.string().trim().min(2, "2–60 characters").max(60, "2–60 characters")),
    storeUrl: optional(z.string().trim().regex(WEB_ADDRESS, STORE_URL_MESSAGE)),
    expectedMonthlyVolume: z.enum(["", "up_to_100", "up_to_1k", "up_to_10k", "up_to_100k", "over_100k"]),
    contactEmail: optional(z.string().trim().email("Enter a valid email address")),
    contactPhone: optional(z.string().trim().regex(/^(\+234\d{10}|0\d{10})$/, "Use 08031234567 or +2348031234567")),
    line1: z.string().trim(),
    line2: z.string().trim(),
    city: z.string().trim(),
    state: z.string().trim(),
    cacNumber: optional(z.string().trim().regex(/^(RC|BN|IT)\s?\d+$/i, "RC, BN or IT followed by digits")),
  })
  .superRefine((v, ctx) => {
    // The address is sent whole, and needs its first line.
    if (!v.line1 && (v.line2 || v.city || v.state)) {
      ctx.addIssue({ code: "custom", path: ["line1"], message: "Enter the first line of the address" });
    }
  });
export type ProfileFormValues = z.infer<typeof profileSchema>;

export const directorSchema = z.object({
  fullName: z.string().trim().min(3, "3–150 characters").max(150, "3–150 characters"),
  idType: z.enum(["nin", "passport", "drivers_licence", "voters_card"]),
  idNumber: z.string().trim().regex(/^[A-Za-z0-9]{5,20}$/, "5–20 letters and digits"),
});
export type DirectorFormValues = z.infer<typeof directorSchema>;
