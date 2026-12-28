/**
 * Safe Supabase configuration helpers.
 * Supports both modern Supabase key names (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` /
 * `SUPABASE_SECRET_KEY`) and legacy names (`NEXT_PUBLIC_SUPABASE_ANON_KEY` /
 * `SUPABASE_SERVICE_ROLE_KEY`).
 *
 * Never throws and never exposes server secret keys to client bundles.
 */
export function getSupabaseUrl() {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || "";
}

export function getSupabasePublicKey() {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  );
}

export function getSupabaseSecretKey() {
  if (typeof window !== "undefined") {
    throw new Error(
      "SECURITY VIOLATION: Server secret key cannot be accessed in the browser."
    );
  }
  return (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ""
  );
}

export function isSupabasePublicConfigured() {
  return Boolean(getSupabaseUrl() && getSupabasePublicKey());
}

export function isSupabaseAdminConfigured() {
  return Boolean(getSupabaseUrl() && getSupabaseSecretKey());
}
