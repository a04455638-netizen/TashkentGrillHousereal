# Tashkent Grill House — Phase 9 Security Report

**Date:** December 28, 2026  
**Scope:** Defensive audit of secrets, headers, authentication, RBAC, Supabase RLS, private receipts, rate limiting, webhooks, error handling, and dependencies.  
**Deployment:** Not deployed yet.

---

## 1. Security Controls Verified
| Control | Status | Details |
|---|---|---|
| **`.gitignore` Secrets Exclusion** | **FIXED & VERIFIED** | Created `.gitignore` excluding `.env`, `.env.local`, `.env*.local`, `*.pem`, `*.key`, `.next/`, `node_modules/` (keeping `.env.example` allowed). |
| **Client Bundle Secret Scan** | **VERIFIED CLEAN** | Scanned **80** files inside `.next/static/` against all non-public `.env.local` secret values & env variable names → **0 leaks found**. |
| **Security Headers** | **IMPLEMENTED** | Added `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, `poweredByHeader: false`, and Telegram-safe `Content-Security-Policy: frame-ancestors 'self' https://web.telegram.org https://*.telegram.org;`. |
| **Admin Route Indexing & Caching** | **IMPLEMENTED** | `/admin/:path*` sends `X-Robots-Tag: noindex, nofollow, noarchive` and `Cache-Control: no-store, max-age=0`. Private pages (`/cart`, `/checkout`, `/orders`, `/profile`, `/admin/login`) set `robots: { index: false, follow: false }`. |
| **Admin Authentication & RBAC** | **VERIFIED** | Unauthenticated `/admin/*` redirects (`307`) to `/admin/login`; unauthenticated `/api/admin/*` returns `401`. Server checks active `public.admin_users` role across `owner`, `manager`, `kitchen`, `developer`. |
| **Supabase RLS & Private Receipts** | **VERIFIED** | `payment_settings` anonymous `SELECT` returns `0` rows. `payment-receipts` bucket is `public: false` (`8MB` limit); admin viewer uses short-lived signed URLs (`120s`). |
| **Webhook Secret Verification** | **VERIFIED** | Both Bot 1 & Bot 2 webhooks reject missing/wrong `x-telegram-bot-api-secret-token` with `401` using constant-time `timingSafeEqual`. Database-backed duplicate update prevention prepared (`0004`). |
| **`initData` HMAC-SHA256 Validation** | **VERIFIED** | `/api/telegram/validate` rejects invalid signatures with `401`, checks 24h freshness, and syncs `customers` server-side only. |
| **Server-Side Totals & Ownership** | **VERIFIED** | `create_order_atomic` recalculates prices strictly from `public.products` and enforces `idempotency_key`. Receipt uploads verify ownership via Supabase Auth, SHA-256 `orderAccessToken`, or verified Telegram `initData`, plus magic-byte MIME validation. |
| **Payment Approval Safety** | **IMPLEMENTED** | Requires valid receipt, explicit funds-received confirmation, and atomic RPC (`approve_payment_atomic`). Blocks duplicate approvals & cancelled orders. Syncs Bot 2 inline buttons when reviewed on Web Admin. |
| **Rate Limiting** | **IMPLEMENTED** | Added sliding-window `checkRateLimit()` (`429` + `Retry-After`) to `/api/orders` (`10/min`), `/api/payments/receipt` (`8/min`), `/api/telegram/validate` (`20/min`), `/api/orders/status` (`30/min`), `/api/admin/upload` (`20/min`), and `/api/admin/payments/review` (`30/min`). |
| **Error Redaction & Health Safety** | **IMPLEMENTED** | Added `redactSensitive()` / `safePublicError()` to prevent stack traces, tokens, or SQL internals from leaking to customers. Hardened `/api/health/system` to omit internal error messages, bucket names, and product counts publicly. |

---

## 2. Dependency Review (`npm audit --omit=dev --audit-level=high`)
- **Finding:** `postcss <=8.5.22` (transitive dependency inside `next@15.x`) — 1 moderate / 1 high advisory (GHSA-qx2v-qp2m-jg93, GHSA-6g55-p6wh-862q, GHSA-fxqj-rqcc-2cmp, GHSA-r28c-9q8g-f849).
- **Mitigation Decision:** Automatic remediation requires a **major breaking upgrade to `next@16.5.3`**. Per project instructions (*avoid unnecessary major dependency upgrades*), `next@15` is kept pinned. None of the advisories apply to untrusted runtime input in this app (PostCSS runs only at trusted build time). Track Next.js 16 upgrade separately before long-term scaling.

---

## 3. Untested Integrations & Recommendations
- **Multi-instance Rate Limiting:** Current rate limiter is in-memory per server instance. For multi-region Vercel/edge scaling, back it with Upstash Redis or platform WAF rules.
- **Live Telegram Bot End-to-End Flow:** Requires HTTPS deployment and webhook registration (`TELEGRAM_SETUP.md`).
- **Authenticated Admin Mutations:** Requires creating the first `owner` account (`ADMIN_SETUP.md`).
