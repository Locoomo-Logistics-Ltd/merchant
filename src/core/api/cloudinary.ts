import { ApiError } from "@/core/api/errors";

export interface CloudinarySignature {
  signature: string;
  timestamp: number;
  apiKey: string;
  cloudName: string;
  folder: string;
}

/**
 * Uploads a file straight to Cloudinary with a one-time signature from
 * our API — the bytes never pass through the Locoomo API, and the upload
 * is `authenticated` (never a public URL). Deliberately its own `fetch`:
 * this third party must not receive our cookies. Returns `public_id`.
 */
export async function uploadToCloudinary(sig: CloudinarySignature, file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", sig.apiKey);
  formData.append("timestamp", String(sig.timestamp));
  formData.append("signature", sig.signature);
  formData.append("folder", sig.folder);
  formData.append("type", "authenticated");

  let response: Response;
  try {
    response = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, {
      method: "POST",
      body: formData,
    });
  } catch {
    throw new ApiError({
      message: "Couldn't reach the upload server. Check your connection and try again.",
      code: "NETWORK_ERROR",
      status: 0,
    });
  }

  const json = (await response.json().catch(() => null)) as { public_id?: string } | null;
  if (!response.ok || !json?.public_id) {
    throw new ApiError({
      message: "We couldn't upload your document. Please try again.",
      code: "UPLOAD_FAILED",
      status: response.status,
    });
  }
  return json.public_id;
}
