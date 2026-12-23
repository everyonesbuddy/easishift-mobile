import { approvalRolesOf, industryOf, scheduleModeOf, termsFor } from "@/config/industries";
import { useAuth } from "@/context/auth-context";

/** The signed-in workspace's industry, its words, and how it builds the schedule. */
export function useIndustry() {
  const { facilityPreferences } = useAuth();
  const industry = industryOf(facilityPreferences);
  const scheduleMode = scheduleModeOf(facilityPreferences);
  const approvalRoles = approvalRolesOf(facilityPreferences);
  return {
    industry,
    terms: termsFor(industry),
    isPublicSafety: industry === "public_safety",
    scheduleMode,
    byBid: scheduleMode === "bid",
    approvalRoles,
  };
}
