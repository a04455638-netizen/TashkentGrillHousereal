import { NextResponse } from "next/server";

/**
 * Lightweight sliding-window in-memory rate limiter for API routes.
 * Note: for multi-region serverless scale, pair with Upstash Redis or edge KV.
 */
const buckets = new Map();

function getClientIp(request) {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

function pruneIfLarge() {
  if (buckets.size < 4000) return;
  const now = Date.now();
  for (const [k, entry] of buckets.entries()) {
    if (entry.resetAt <= now) buckets.delete(k);
  }
}

export function checkRateLimit(request, { keyPrefix, limit = 20, windowMs = 60_000 }) {
  pruneIfLarge();
  const ip = getClientIp(request);
  const key = `${keyPrefix}:${ip}`;
  const now = Date.now();

  let entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowMs };
  }

  entry.count += 1;
  buckets.set(key, entry);

  const remaining = Math.max(0, limit - entry.count);
  const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

  if (entry.count > limit) {
    return {
      allowed: false,
      response: NextResponse.json(
        { ok: false, error: "Too many requests. Please wait a moment and try again." },
        {
          status: 429,
          headers: {
            "Retry-After": String(retryAfterSec),
            "X-RateLimit-Limit": String(limit),
            "X-RateLimit-Remaining": "0",
          },
        }
      ),
    };
  }

  return { allowed: true, remaining };
}
