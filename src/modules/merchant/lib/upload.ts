import { uploadToCloudinary, type CloudinarySignature } from "@/core/api/cloudinary";

export const UPLOAD_ACCEPT = "image/jpeg,image/png,application/pdf";
const ALLOWED = new Set(UPLOAD_ACCEPT.split(","));
const MAX_BYTES = 10 * 1024 * 1024;

/** A message when the file can't be uploaded (guide §7.3: JPG, PNG or PDF, ≤ 10 MB). */
export function checkUploadFile(file: File): string | null {
  if (!ALLOWED.has(file.type)) return "Choose a JPG, PNG or PDF file.";
  if (file.size > MAX_BYTES) return "That file is over 10 MB. Choose a smaller one.";
  return null;
}

/** One signature per file: fetch a fresh one each time. Returns the Cloudinary `public_id`. */
export async function uploadPrivateFile(
  getSignature: () => Promise<CloudinarySignature>,
  file: File
): Promise<string> {
  return uploadToCloudinary(await getSignature(), file);
}
