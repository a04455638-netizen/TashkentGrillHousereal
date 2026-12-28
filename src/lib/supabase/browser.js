"use client";

import { createBrowserClient } from "@supabase/ssr";
import {
  getSupabasePublicKey,
  getSupabaseUrl,
  isSupabasePublicConfigured,
} from "@/lib/supabase/config";

let cachedClient = null;

/**
 * Browser-safe Supabase client.
 * Uses ONLY the public URL and publishable/anon key.
 * Returns null gracefully when Supabase is not yet configured.
 */
export function createBrowserSupabaseClient() {
  if (!isSupabasePublicConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createBrowserClient(
      getSupabaseUrl(),
      getSupabasePublicKey()
    );
  }
  return cachedClient;
}
