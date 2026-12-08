# Security Summary

## Scope & Reviewed Modules
- **Server Entry & API Layer**: `server.ts`, `server/app.ts`, `server/db.ts`, `server/security.ts`
- **Frontend Auth, Portal & Dashboard**: `src/App.tsx`, `src/services/api.ts`, `src/components/auth/AuthPortalScreen.tsx`, `src/components/dashboard/DashboardShell.tsx`, `src/components/dashboard/SettingsView.tsx`, `src/components/dashboard/ServicesView.tsx`, `src/components/dashboard/PaymentsView.tsx`, `src/components/dashboard/AiAdvisorView.tsx`, `src/components/dashboard/AnalyticsCenterView.tsx`, `src/components/dashboard/CommandCenterView.tsx`, `src/components/portal/CustomerBookingPortal.tsx`
- **Automated Verification Suite**: `scripts/security_and_qa_suite.ts`

## Implemented Controls
1. **Multi-Tenant Data Isolation (`salon_id`)**:
   - Every tenant-owned table (`users`, `sessions`, `roles_permissions`, `branches`, `service_categories`, `services`, `service_images`, `staff`, `customers`, `bookings`, `booking_items`, `waitlist`, `payments_records`, `campaigns`, `analytics_events`, `uploaded_assets`, `audit_logs`, `subscription_records`) stores a mandatory `salon_id` foreign key.
   - All authenticated routes resolve `salonId` strictly from the verified session (`getAuth(req).salonId`), never from request parameters or body fields.
   - Public booking routes scope all lookups, specialist directories, busy slots, service pricing, and reference codes strictly to the resolved `:slug` salon. Public slot availability returns only `{ staffId, date, startTime, durationMinutes }` with zero customer PII.
2. **Authentication, Password Hygiene & Session Management**:
   - Passwords are hashed using Node's `crypto.scryptSync` with a random 16-byte per-user salt and verified with `crypto.timingSafeEqual`.
   - Seeded owner accounts ship with no pre-set password (`null`) and require an explicit first-run owner claim (`POST /api/auth/claim-owner`, blocked with HTTP `409` once claimed).
   - Session bearer tokens are generated with 32 bytes of `crypto.randomBytes`, stored server-side only as HMAC-SHA256 digests (`hashToken`), held client-side strictly in JavaScript memory (`memoryAuthToken` in `src/services/api.ts` — never in `localStorage` or `sessionStorage`), and revoked server-side on logout, user deactivation, and password reset.
   - Supports 2FA OTP challenges (`POST /api/auth/mfa/toggle` + `POST /api/auth/login`), contact verification codes (`POST /api/auth/request-verification` + `POST /api/auth/verify-contact`), and password reset tokens with expiration.
3. **Server-Side RBAC Enforcement**:
   - Every dashboard route enforces `requireAuth` and `requirePermission(section, action)` against the `roles_permissions` table for the authenticated user's `roleKey`.
   - `GET /api/dashboard/bootstrap` omits restricted collections (`clients`, `transactions`, `campaigns`, `appointments`, `waitlist`) when the user's role lacks `view` permission.
   - Modifying the RBAC matrix (`PUT /api/dashboard/rbac`) and exporting full tenant backups (`GET /api/dashboard/admin/backup`) are restricted exclusively to `owner`, while audit logs (`GET /api/dashboard/audit-logs`) are restricted to `owner` and `manager`.
4. **Concurrency Lock & Double-Booking Prevention**:
   - Booking creation (`POST /api/public/:slug/bookings`, `POST /api/dashboard/bookings`, `POST /api/dashboard/waitlist/:id/convert`) and rescheduling (`PATCH /api/public/:slug/bookings/:ref`, `PATCH /api/dashboard/bookings/:id`) execute inside SQLite `BEGIN IMMEDIATE` transactions.
   - Overlapping staff intervals (`startA < endB && endA > startB`) are rejected atomically with HTTP `409 booking_conflict`.
   - Public booking totals and durations are always recomputed server-side from authoritative `services` rows belonging to the target salon.
5. **Upload Hardening**:
   - `POST /api/dashboard/uploads` enforces a 2 MB maximum decoded payload (`413` on overflow), rejects markup/script headers (`<script`, `<svg`, `<!doctype`, `<html`), validates magic bytes for JPEG/PNG/WebP (`400` otherwise), writes UUID-named files confined to `data/uploads/`, and serves them with `X-Content-Type-Options: nosniff` and strict filename regex validation (`^[a-f0-9-]+\.(jpg|png|webp)$`).
6. **AI Advisor Guardrails & Secret Isolation**:
   - `GEMINI_API_KEY` is read exclusively server-side (`process.env.GEMINI_API_KEY`) and returns `503` gracefully if unconfigured.
   - `POST /api/dashboard/ai-advisor` screens questions via `sanitizePromptForAi` before model invocation, blocks prompt-injection / data-exfiltration attempts with HTTP `400 policy_blocked`, logs an audit entry (`ai_prompt_injection_blocked`), and strips financial aggregates when the role lacks `analytics:financials`.
7. **Transport, Origin & Rate-Limit Hardening**:
   - `securityHeadersMiddleware` sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cache-Control: no-store` on `/api/*`, and omits `X-Frame-Options` to allow iframe preview embedding.
   - `corsMiddleware` blocks unapproved external `Origin` headers on `/api/*` with HTTP `403 origin_not_allowed`.
   - Sliding-window rate limiters guard auth, public booking, and AI advisor endpoints (`429 rate_limited`).

---

## PoC Verification

All checks below were executed live against an isolated SQLite database via `node scripts/security_and_qa_suite.ts` after the final code edit:

### Execution Command & Observed Output
```text
$ rm -f /tmp/serene-boot-check.db* && node scripts/security_and_qa_suite.ts
PASS | SecurityHeaders | HTTP 200, nosniff+no-store present, X-Frame-Options absent
PASS | CORSBlocking | HTTP 403 (origin_not_allowed)
PASS | AuthLifecycle | Claim=201, Reclaim=409, BadPw=401, 2FA+Verify=200, ResetInvalidatesOldSession=401
PASS | MultiTenantIsolation | NewTenantEmpty=true, CrossTenantBookingPatch=404, CrossTenantServiceDelete=404
PASS | ServerRBACEnforcement | Specialist blocked (403) across RBAC, Payments, Settings, AI, Backup, Audit; restricted bootstrap arrays empty
PASS | ConcurrencyAndPortal | Promise.all=[201,409], ServerTotal=440 SAR, RescheduleConflict=409, RescheduleOk=200, Cancel(REQ-2026-2855)=200
PASS | PaymentsAndSQLAnalytics | Partial(due=250) + Unpaid(due=300) + RealSQLAnalytics=200
PASS | UploadSecurity | SpoofScript=400, >2MB=413, ValidPNG=201, Serve=200(nosniff), Traversal=400
PASS | AIDefenseBackupAndRateLimit | PromptInjection=400+AuditLogged, BackupSHA256Verified=true, RateLimiterTriggered429=true
PASS | LogoutInvalidation | Logout=200, PostLogoutAccess=401

ALL_SECURITY_CONCURRENCY_AND_QA_TESTS_PASSED
```

### Verification Trace Summary
1. **Security Headers & CORS**: `GET /api/health` returned `200` with `x-content-type-options: nosniff`, `cache-control: no-store`, `referrer-policy: strict-origin-when-cross-origin`, and no `x-frame-options`; requesting `/api/health` with `Origin: https://evil-attacker.example` returned `403 origin_not_allowed`.
2. **Auth & Session Revocation**: Claiming `maison-layla` succeeded (`201`), a second claim was rejected (`409`), wrong password returned `401`, enabling MFA enforced a 6-digit OTP challenge on sign-in (`mfaRequired: true`), contact verification succeeded (`emailVerified: true`), and completing password reset invalidated the prior bearer token (`401` on `GET /api/dashboard/bootstrap`).
3. **Multi-Tenant Isolation**: Registering `rose-atelier` initialized an empty salon (`appointments: []`, `transactions: []`), and cross-tenant `PATCH /api/dashboard/bookings/:id` and `DELETE /api/dashboard/services/:id` against `maison-layla` records returned `404`.
4. **Server RBAC**: A `specialist` user received empty restricted arrays (`transactions: []`, `campaigns: []`) from bootstrap and received `403` on client note edits, RBAC updates, payment recording, settings updates, AI Advisor queries, backup export, and audit logs.
5. **Concurrent Booking Lock & Price Integrity**: Firing two simultaneous `POST /api/public/maison-layla/bookings` requests with `Promise.all` for `st-sara` on `2026-12-10` at `14:30` (with tampered `totalPrice: 1`) produced strictly `[201, 409]`, returned server-computed `totalPrice: 440`, rejected an overlapping reschedule (`409`), accepted an open reschedule (`200`), and cancelled cleanly (`200`).
6. **Upload Hardening**: Script-spoofed PNG returned `400`, >2 MB payload returned `413`, valid 1x1 PNG returned `201` and served with `nosniff`, and path traversal returned `400`.
7. **AI Defense, Backup SHA-256 & Rate Limiter**: Prompt injection attempt returned `400 policy_blocked` and logged `ai_prompt_injection_blocked` in `audit_logs`; backup export checksum matched computed SHA-256; rapid unbypassed login attempts triggered `429 rate_limited`; logout invalidated the active session (`401`).
