// Industries, as on the web (src/config/industries.js) and the server
// (config/industries.js): the scheduling core is shared; the industry
// changes the words people see and which optional features are on.

export type Industry = "care" | "public_safety";
export type ScheduleMode = "weekly" | "bid";

type Prefs = Record<string, unknown> | null | undefined;

const TERMS = {
  care: {
    staff: "Staff",
    staffOne: "staff member",
    schedule: "Schedule",
    needs: "Weekly Needs",
    swaps: "Swaps",
    timeOff: "Time off",
  },
  public_safety: {
    staff: "Officers",
    staffOne: "officer",
    schedule: "Roster",
    needs: "Minimum Staffing",
    swaps: "Trades",
    timeOff: "Time off",
  },
} as const;

export type Terms = (typeof TERMS)[Industry];

export const industryOf = (prefs: Prefs): Industry =>
  (prefs as { industry?: string } | null)?.industry === "public_safety" ? "public_safety" : "care";

export const termsFor = (industry: Industry): Terms => TERMS[industry] || TERMS.care;

/** "bid" when the workspace builds its roster from bids; otherwise "weekly". */
export const scheduleModeOf = (prefs: Prefs): ScheduleMode =>
  (prefs as { bidding?: { enabled?: boolean } } | null)?.bidding?.enabled ? "bid" : "weekly";

/** Roles whose overtime pickups need a supervisor to approve. */
export const approvalRolesOf = (prefs: Prefs): string[] =>
  ((prefs as { overtime?: { approvalRoles?: string[] } } | null)?.overtime?.approvalRoles || []).filter(Boolean);

/** "voluntary" -> "Voluntary", "comp" -> "Comp time". */
export const otLabel = (code?: string | null) => {
  if (!code) return "";
  if (code === "comp") return "Comp time";
  const s = String(code).replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};
