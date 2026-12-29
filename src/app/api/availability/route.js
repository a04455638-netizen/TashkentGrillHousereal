import { NextResponse } from "next/server";
import { getServerOrderingAvailability } from "@/lib/availabilityServer";
import { AVAILABILITY_MESSAGES, getAvailabilityBlockedMessage } from "@/lib/availability";

export const dynamic = "force-dynamic";

export async function GET() {
  const availability = await getServerOrderingAvailability();
  return NextResponse.json(
    {
      ok: true,
      ...availability,
      message: availability.canOrder
        ? null
        : getAvailabilityBlockedMessage(availability.reason, "en"),
      messages: availability.canOrder
        ? null
        : AVAILABILITY_MESSAGES[availability.reason] || AVAILABILITY_MESSAGES.paused,
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      },
    }
  );
}
