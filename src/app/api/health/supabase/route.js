import { NextResponse } from "next/server";
import { isSupabasePublicConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { safePublicError } from "@/lib/security/errors";

/**
 * Honest Supabase Connectivity Health Check.
 * Never claims the database is connected unless credentials are set AND a live query succeeds.
 */
export async function GET() {
  if (!isSupabasePublicConfigured()) {
    return NextResponse.json({
      configured: false,
      connected: false,
      mode: "demo",
      message:
        "Supabase environment variables are not configured. Running in local demo mode.",
    });
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.from("categories").select("id").limit(1);
    if (error) {
      return NextResponse.json(
        {
          configured: true,
          connected: false,
          mode: "error",
          message: safePublicError(error, "Database connectivity check failed."),
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      configured: true,
      connected: true,
      mode: "live",
      message: "Supabase connection verified.",
    });
  } catch (error) {
    return NextResponse.json(
      {
        configured: true,
        connected: false,
        mode: "error",
        message: safePublicError(error, "Connection failed."),
      },
      { status: 503 }
    );
  }
}
