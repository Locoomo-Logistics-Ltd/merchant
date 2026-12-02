import { z } from "zod";
import { isValidPhone } from "@/lib/phone";
import { nairaToKobo } from "@/modules/merchant/lib/format";
import type { CreateShipmentPayload } from "@/core/types";

const text = z.string().trim();

/** `POST /merchant/shipments` (guide §12.4). The two Node choices live outside the form (`NodePicker`). */
export const shipmentSchema = z
  .object({
    reference: text.min(1, "Enter your reference").max(64, "At most 64 characters"),
    receiverName: text.min(2, "2–100 characters").max(100, "2–100 characters"),
    receiverPhone: text.refine((v) => isValidPhone(v.replace(/[\s-]/g, "")), "Enter a valid phone number, e.g. 0803 123 4567"),
    receiverEmail: z.union([z.literal(""), text.email("Enter a valid email address")]),
    description: text.min(1, "Say what's inside").max(500, "At most 500 characters"),
    size: z.enum(["small", "medium", "large", "extra_large"]),
    weightKg: text,
    lengthCm: text,
    widthCm: text,
    heightCm: text,
    handling: z.array(z.enum(["fragile", "keep_upright", "perishable", "liquid"])),
    declaredValueNaira: text,
    externalBarcode: text,
    notifyReceiver: z.enum(["locoomo", "merchant", "both"]),
    metadata: z.string(),
  })
  .superRefine((v, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (v.weightKg) {
      const n = Number(v.weightKg);
      if (!(n >= 0.1 && n <= 1000)) issue("weightKg", "Between 0.1 and 1000 kg");
    }
    const dims = ["lengthCm", "widthCm", "heightCm"] as const;
    if (dims.some((d) => v[d])) {
      for (const d of dims) {
        const n = Number(v[d]);
        if (!v[d]) issue(d, "All three, or none");
        else if (!(n >= 1 && n <= 500)) issue(d, "1–500 cm");
      }
    }
    if (v.declaredValueNaira && nairaToKobo(v.declaredValueNaira) === null) issue("declaredValueNaira", "Enter an amount, e.g. 25000");
    const problem = parseMetadata(v.metadata).error;
    if (problem) issue("metadata", problem);
  });

export type ShipmentFormValues = z.infer<typeof shipmentSchema>;

export const EMPTY_SHIPMENT: ShipmentFormValues = {
  reference: "", receiverName: "", receiverPhone: "", receiverEmail: "", description: "", size: "small",
  weightKg: "", lengthCm: "", widthCm: "", heightCm: "", handling: [], declaredValueNaira: "",
  externalBarcode: "", notifyReceiver: "locoomo", metadata: "",
};

/** One `key=value` per line. Limits per the API: 50 keys (≤ 40 chars), values ≤ 500 chars. */
export function parseMetadata(input: string): { value: Record<string, string>; error: string | null } {
  const value: Record<string, string> = {};
  const lines = input.split("\n").map((line) => line.trim()).filter(Boolean);
  for (const line of lines) {
    const at = line.indexOf("=");
    const key = line.slice(0, at).trim();
    const entry = line.slice(at + 1).trim();
    if (at < 1 || !key) return { value, error: "Write each line as key=value" };
    if (key.length > 40 || entry.length > 500) return { value, error: "Keys up to 40 characters, values up to 500" };
    value[key] = entry;
  }
  if (Object.keys(value).length > 50) return { value, error: "At most 50 keys" };
  return { value, error: null };
}

const optionalNumber = (v: string) => (v ? Number(v) : undefined);

/** Form values → the API body without `destinationNodeId` (a pick link has none). Only filled-in fields are sent: unknown or empty ones are rejected. */
export function toShipmentDraft(
  v: ShipmentFormValues,
  origin: CreateShipmentPayload["origin"]
): Omit<CreateShipmentPayload, "destinationNodeId"> {
  const weightKg = optionalNumber(v.weightKg);
  const declared = v.declaredValueNaira ? nairaToKobo(v.declaredValueNaira) : null;
  const metadata = parseMetadata(v.metadata).value;
  return {
    reference: v.reference,
    ...(origin ? { origin } : {}),
    receiver: { name: v.receiverName, phone: v.receiverPhone, ...(v.receiverEmail ? { email: v.receiverEmail } : {}) },
    parcel: {
      description: v.description,
      size: v.size,
      ...(weightKg ? { weightKg } : {}),
      ...(v.lengthCm ? { lengthCm: Number(v.lengthCm), widthCm: Number(v.widthCm), heightCm: Number(v.heightCm) } : {}),
      ...(v.handling.length ? { handling: v.handling } : {}),
      ...(declared !== null ? { declaredValueKobo: declared } : {}),
    },
    ...(v.externalBarcode ? { externalBarcode: v.externalBarcode } : {}),
    ...(v.notifyReceiver !== "locoomo" ? { notifyReceiver: v.notifyReceiver } : {}),
    ...(Object.keys(metadata).length ? { metadata } : {}),
  };
}

/** API `details[].field` → form field. */
export const SHIPMENT_API_FIELDS: Record<keyof ShipmentFormValues, string> = {
  reference: "reference", receiverName: "receiver.name", receiverPhone: "receiver.phone", receiverEmail: "receiver.email",
  description: "parcel.description", size: "parcel.size", weightKg: "parcel.weightKg", lengthCm: "parcel.lengthCm",
  widthCm: "parcel.widthCm", heightCm: "parcel.heightCm", handling: "parcel.handling",
  declaredValueNaira: "parcel.declaredValueKobo", externalBarcode: "externalBarcode", notifyReceiver: "notifyReceiver", metadata: "metadata",
};
