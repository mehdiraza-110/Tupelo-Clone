/** Alerts a user can switch off. Task reminders are separate and always on. A missing preference means "on". */
export const NOTIFY_KEYS = {
  newInquiry: { label: "New inquiries", description: "When a buyer inquires on a listing." },
  ndaSigned: { label: "NDA signed", description: "When a buyer signs your NDA." },
  unlockRequest: { label: "Unlock requests", description: "When a buyer is waiting for manually released files." },
  bounced: { label: "Bounced emails", description: "When a campaign email bounces." },
} as const;
export type NotifyKey = keyof typeof NOTIFY_KEYS;
