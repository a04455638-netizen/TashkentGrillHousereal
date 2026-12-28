import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import {
  getSupabasePublicKey,
  getSupabaseSecretKey,
  getSupabaseUrl,
  isSupabaseAdminConfigured,
  isSupabasePublicConfigured,
} from "@/lib/supabase/config";

/**
 * Cookie-aware Server Component / Route Handler Supabase client.
 * Respects Row Level Security for the active authenticated user.
 */
export async function createServerSupabaseClient() {
  if (!isSupabasePublicConfigured()) return null;

  const cookieStore = await cookies();
  return createServerClient(getSupabaseUrl(), getSupabasePublicKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Ignored inside read-only Server Components
        }
      },
    },
  });
}

/**
 * Privileged Server-Only Admin Client using SUPABASE_SECRET_KEY (or legacy
 * SUPABASE_SERVICE_ROLE_KEY). NEVER import this file into any Client Component.
 */
export function createAdminSupabaseClient() {
  if (typeof window !== "undefined") {
    throw new Error(
      "SECURITY VIOLATION: createAdminSupabaseClient cannot run in the browser."
    );
  }
  if (!isSupabaseAdminConfigured()) return null;

  return createClient(getSupabaseUrl(), getSupabaseSecretKey(), {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
