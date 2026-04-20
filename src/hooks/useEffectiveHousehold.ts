import { useAuth } from '@/contexts/AuthContext';
import { useImpersonation } from '@/contexts/ImpersonationContext';

/**
 * Returns the household id that current actions should target.
 * - Normal users: their own profile.household_id
 * - Super-admin in impersonation mode: the active household
 *
 * Also returns `actedByAdminId` which should be set on every insert
 * mutation when impersonating, for audit trail purposes.
 */
export function useEffectiveHousehold() {
  const { profile, user } = useAuth();
  const { activeHouseholdId, isImpersonating } = useImpersonation();

  const effectiveHouseholdId = isImpersonating
    ? activeHouseholdId
    : profile?.household_id ?? null;

  return {
    effectiveHouseholdId,
    isImpersonating,
    /** When impersonating, the super-admin user id; otherwise null. */
    actedByAdminId: isImpersonating ? user?.id ?? null : null,
    /** Profile id to use for `created_by_profile_id`. NULL while impersonating
     *  (super-admin doesn't have a profile in the target household). */
    effectiveProfileId: isImpersonating ? null : profile?.id ?? null,
  };
}
