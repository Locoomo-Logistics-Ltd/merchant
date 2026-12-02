import type { Metadata } from "next";

// The URL carries an invitation token: never send it onward in a Referer header.
export const metadata: Metadata = {
  title: "Team invitation | Locoomo",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default function InviteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
