import { createAdminSupabaseClient } from "@/lib/supabase/server";

// Safe in-memory fallback if optional migration 0004 hasn't been executed yet
const memorySeen = new Set();

/**
 * Claim a Telegram webhook update ID exactly once.
 * Returns `true` if this is the first time processing this update, `false` if duplicate.
 */
export async function claimTelegramUpdate(botType, updateId, eventKind = "update") {
  if (!Number.isFinite(Number(updateId))) return true;
  const key = `${botType}:${updateId}`;

  const admin = createAdminSupabaseClient();
  if (admin) {
    try {
      const { error } = await admin.from("telegram_processed_updates").insert({
        bot_type: botType,
        update_id: Number(updateId),
        event_kind: eventKind,
      });

      if (!error) return true;
      // Postgres unique violation = duplicate update already processed
      if (error.code === "23505" || /duplicate key/i.test(error.message || "")) {
        return false;
      }
      // Missing table fallback (if 0004 not run yet)
      if (/relation .* does not exist|schema cache/i.test(error.message || "")) {
        if (memorySeen.has(key)) return false;
        memorySeen.add(key);
        if (memorySeen.size > 2000) memorySeen.clear();
        return true;
      }
    } catch {
      // Fall through to memory guard
    }
  }

  if (memorySeen.has(key)) return false;
  memorySeen.add(key);
  if (memorySeen.size > 2000) memorySeen.clear();
  return true;
}
