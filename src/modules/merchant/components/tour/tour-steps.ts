import { ROUTES } from "@/core/config/constants";
import type { MerchantPermission, Mode } from "@/core/types";

export interface TourStep {
  id: string;
  title: string;
  body: string;
  /** The `data-tour` value of what to highlight. Without one, the step is a centred card. */
  target?: string;
  points?: string[];
}

/** How a parcel moves (guide §1). */
const PARCEL_JOURNEY = [
  "You create a shipment to the Node (Locoomo pickup point) your buyer chose.",
  "You drop the parcel off. It's measured, and the fee is charged.",
  "Locoomo moves it to the buyer's Node and tells them it's ready.",
  "The buyer collects it with a one-time code, or photo ID if the code is lost. They have 7 working days.",
  "If they don't, it comes back to where you dropped it off, for you to collect.",
];

/** The steps for this person: nothing about areas their role can't open. */
export function tourSteps({ firstName, can, mode }: { firstName: string; can: (permission: MerchantPermission) => boolean; mode: Mode }): TourStep[] {
  const reads = can("shipments.read");
  const writes = can("shipments.write");
  const steps: (TourStep | false)[] = [
    {
      id: "welcome",
      title: `Welcome to Locoomo${firstName ? `, ${firstName}` : ""}`,
      body: "Here's how a parcel reaches your buyer. A short tour then shows you where everything is.",
      points: PARCEL_JOURNEY,
    },
    {
      id: "mode",
      target: "mode",
      title: "Test and Live",
      body: "Test is for practice: nothing reaches real Nodes, buyers or money. Live is for real parcels, and unlocks once Locoomo approves your business.",
    },
    reads && {
      id: "shipments",
      target: ROUTES.merchantShipments,
      title: "Shipments",
      body: writes
        ? `Create and follow your parcels here.${mode === "test" ? " Test parcels don't move by themselves: open one and use Simulate to walk it through delivery." : ""}`
        : "Follow your business's parcels here.",
    },
    {
      id: "wallet",
      target: ROUTES.merchantWallet,
      title: "Wallet",
      body: "Shipping is paid from a prepaid wallet. Creating a shipment holds the fee. It's charged at drop-off, and may change after measuring. If you cancel before then, the hold is released. Test has its own practice money.",
    },
    reads && {
      id: "pick-links",
      target: ROUTES.merchantPickLinks,
      title: "Pick links",
      body: `Selling on WhatsApp or Instagram? ${writes ? "Send your buyer a link so they can choose" : "A pick link lets a buyer choose"} their own Node.`,
    },
    reads && {
      id: "returns",
      target: ROUTES.merchantReturns,
      title: "Returns and claims",
      body: "Parcels that come back are listed in Returns. If a parcel is lost, damaged or has a missing item, you can file a claim. Do it within 30 days of its last status change.",
    },
    {
      id: "settings",
      target: ROUTES.merchantSettings,
      title: "Settings",
      body: [
        can("account.manage") ? "Your business details, team and security are here." : "Your team and security settings are here.",
        can("developers.manage") ? "So are API keys and webhooks, for connecting your own website or system." : "",
      ].filter(Boolean).join(" "),
    },
    {
      id: "finish",
      target: "tutorial",
      title: "You're ready",
      body: "You can watch this again anytime with the Tutorial button.",
    },
  ];
  return steps.filter((step): step is TourStep => step !== false);
}
