import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { normalizeAvailabilityFromSettings } from "@/lib/availability";

/**
 * Server-side authoritative ordering availability check.
 * Queries live `public.restaurant_settings` (never cached).
 */
export async function getServerOrderingAvailability() {
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return {
      isOpen: true,
      paused: false,
      pickupEnabled: true,
      canOrder: true,
      reason: null,
      updatedAt: null,
      source: "fallback_no_db",
    };
  }

  const { data, error } = await admin
    .from("restaurant_settings")
    .select("key, value, updated_at")
    .in("key", ["ordering_status", "fulfillment"]);

  if (error) {
    // Fail closed on unexpected database errors reading availability
    return {
      isOpen: false,
      paused: true,
      pickupEnabled: false,
      canOrder: false,
      reason: "paused",
      updatedAt: null,
      source: "error_fail_closed",
    };
  }

  const map = {};
  let latestUpdated = null;
  for (const row of data || []) {
    map[row.key] = row.value || {};
    if (row.updated_at && (!latestUpdated || row.updated_at > latestUpdated)) {
      latestUpdated = row.updated_at;
    }
  }

  const normalized = normalizeAvailabilityFromSettings(map);
  return {
    ...normalized,
    updatedAt: latestUpdated || normalized.updatedAt,
    source: "supabase",
  };
}
