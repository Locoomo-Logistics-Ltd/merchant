import { env } from "@/core/config/env";

/** A link into the Locoomo app (a different origin), or `null` if it isn't configured. */
export function consumerAppLink(path: string): string | null {
  return env.consumerAppUrl ? `${env.consumerAppUrl}${path}` : null;
}
