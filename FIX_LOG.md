# JanaSeva Phase-1 Audit Remediation Log

**Branch:** `fix/phase1-audit`  
**Execution Date:** November 26, 2026  
**Auditor & Engineer:** Antigravity Senior UI/UX & Backend Lead  

---

## 1. Remediation Fixes Table

| Fix ID | Spec / Audit Ref | Status | Files Changed | How Verified | Implementation Notes |
| :---: | :---: | :---: | :--- | :--- | :--- |
| **A1** | F15.1, F15.9, F17.1, F17.2 | **Done** | `backend/src/routes/adminRoutes.js` | Unit tests & Supertest regression test returning 401 for unauthenticated and 403 for volunteers | Replaced `optionalAuthenticateUser` with `authenticateUser` followed by `requireRole('admin', 'super_admin')` on all admin endpoints. |
| **A2** | F15.1, F17.2 | **Done** | `src/App.jsx`, `src/components/ProtectedRoute.jsx` | Frontend production build (`npm run build`) and route guard redirect test | Added `requireAdmin={true}` property to `ProtectedRoute` and wrapped `<AdminShell />`, ensuring unauthenticated users redirect to login and non-admins redirect to dashboard. |
| **A3** | F2.2, F17.2 | **Done** | `backend/src/controllers/authController.js` | Regression tests verifying registration with `role: 'admin'` forces `volunteer`, and profile update rejects role/status modifications | Forced `role = 'volunteer'` unconditionally during registration; whitelisted allowed fields (`name`, `phone`, `avatar`) in `updateProfile`. |
| **A4** | F5.4, F15.5, F17.2 | **Done** | `backend/src/routes/hubRoutes.js`, `backend/src/controllers/hubController.js` | Supertest regression tests asserting 401 for guests, 403 for volunteers, 201 for admin | Protected `POST /`, `PATCH /:hubId`, `PUT /:hubId`, and `DELETE /:hubId` with `authenticateUser, requireRole('admin', 'super_admin')`. |
| **A5** | F4.6, F17.6 | **Done** | `backend/src/utils/tokens.js`, `backend/src/controllers/authController.js` | Cryptographic HMAC test, tampered payload test, expired timestamp test | Recomputed HMAC using `crypto.timingSafeEqual` over `${volunteerId}:${timestamp}`; enforced TTL; fails closed if `QR_SECRET` is unset; rejects malformed signed tokens with 401. |
| **A6** | F3.6, F11.5, F17.4 | **Done** | `backend/src/sockets/socketManager.js` | Socket authorization verification & room routing logic review | Replaced global `io.emit('activity:new')` with role-scoped emissions to `admin` room and volunteer-scoped rooms (`volunteer:${id}`). Kept inventory event payloads strictly anonymized. |
| **B1** | F9.5, F17.7 | **Done** | `backend/src/controllers/kioskController.js`, `backend/src/controllers/volunteerController.js` | Concurrent `Promise.all` collection test ensuring exactly one 200, one 409, and single inventory decrement | Atomic reservation locking via `findOneAndUpdate({ status: 'confirmed' })` and conditional stock decrement `{ qtyReserved: { $gte: reqQty } }` with automatic rollback compensation on failure. |
| **B2** | F10.2, F10.3, F10.4 | **Done** | `backend/src/controllers/volunteerController.js`, `src/pages/DistributionsPage.jsx` | Supertest regression test verifying distribution over remaining balance returns 400 and Hub inventory is unchanged | Replaced missing client fields with aggregated `remainingQuantity`; strictly enforced `distQty <= remainingQuantity` atomically; verified Hub inventory is never touched. |
| **B3** | F6.2, F6.3, F6.8 | **Done** | `backend/src/controllers/kioskController.js`, `backend/src/models/Donation.js`, `src/components/HubKioskShell.jsx` | Category validation test and repeat `idempotencyKey` replay test | Validated categories against `['food', 'cloth', 'books', 'other']`; validated positive quantities; stored `idempotencyKey` with unique sparse index returning idempotent replays. |
| **C1** | F6.4, F6.5, F6.6, F6.7, F6.10 | **Done** | `backend/src/models/Donation.js`, `backend/src/controllers/kioskController.js`, `src/components/HubKioskShell.jsx` | Food safety expiry test, damaged item rejection test, Hub Kiosk assessment render, and `npm run build` | Added `acceptedQuantity`, `rejectedQuantity`, `rejectionReason`, `outcome` to Donation; enforced configurable food freshness threshold; stock created ONLY on accepted items; updated Kiosk thankyou UI. |
| **D1** | F19.1, F20.1 | **Done** | `backend/tests/setup.js`, `backend/src/config/db.js`, `backend/vitest.config.js` | Executed 33 backend tests in ~8.4s with 100% pass rate | Built hermetic in-memory MongoDB runner using `MongoMemoryServer` with system binary fallback, seeded test fixtures, and safety guards preventing connection to live databases. |
| **D2** | F19.2, F19.4 | **Done** | `backend/tests/regression.test.js` | 19 automated regression tests passing across all security, atomicity, and feature vectors | Added test suites covering A1, A3, A4, A5, B1 (concurrent collection race), B2 (distribution balance), B3 (category & idempotency), and C1 (food safety & rejection). |
| **E1** | F7.2 | **Done** | `backend/src/controllers/hubController.js`, `src/pages/ExploreHubsPage.jsx`, `src/pages/ExploreResourcesPage.jsx` | Supertest query verification and frontend compilation | Normalized `radius` vs `radiusKm` in backend and frontend; removed hardcoded `'Within 3 km'` text in resources explorer. |
| **E2** | F7.4, F16.3 | **Done** | `backend/src/controllers/hubController.js`, `backend/src/models/Inventory.js` | Tested inventory query excluding expired batches | Added `$or: [{ expiryDate: null }, { expiryDate: { $gt: now } }]` filter to discovery queries; added `'damaged'`, `'disputed'` to `Inventory.status` enum. |
| **E3** | F3.5, F14.1 | **Done** | `backend/src/controllers/volunteerController.js` | Tested `/api/volunteers/dashboard` response metrics | Replaced arbitrary `(collectionsCount * 5)` multiplier with real database aggregation of accepted donations and distributed items; added category-wise impact metrics. |
| **E4** | F2.8, F17.2 | **Done** | `backend/src/controllers/volunteerController.js` | Verified rejection of suspended accounts attempting reservations/distributions | Enforced account status check (`user.status !== 'suspended'`) on backend reservation and distribution endpoints. |

---

## 2. Still Open Items (Outside Phase-1 Core Scope)

The following items were identified in `PHASE1_AUDIT.md` as architectural enhancements or extended Phase-2 features. They were not modified in this branch to maintain system stability and respect strict Phase-1 scope boundaries:

| Item Ref | Description | Recommended Scope | Effort Estimate | Technical Requirements & Notes |
| :---: | :--- | :---: | :---: | :--- |
| **F8.5** | **Automated Expired Reservation Sweeper** | Phase 1.5 | **M (Medium)** | Introduce a scheduled background cron (`node-cron` or Agenda worker) that polls every 10 minutes for reservations with `status === 'confirmed'` and `expiresAt < new Date()`, releasing reserved stock back to `qtyAvailable`. (Currently expired reservations are lazily validated upon kiosk scan). |
| **F9.6 / F6.10** | **Offline-First Kiosk Transaction Queue** | Phase 2 | **L (Large)** | ServiceWorker + IndexedDB / SQLite client store in `HubKioskShell.jsx` for queuing scans, collections, and donations during network interruptions with two-way sync conflict reconciliation. |
| **F15.3** | **Partner Organization Quota Allocations** | Phase 2 | **M (Medium)** | Accredited NGO / shelter profile schema, quarterly resource allocations, and institutional pickup passes. Currently rendered via clean placeholder in `AdminPlaceholderPage.jsx`. |
| **F15.6** | **Maker-Checker Workflow for High-Volume Intakes** | Phase 2 | **M (Medium)** | Two-person rule (volunteer deposit -> Hub supervisor review) for parcel quantities exceeding 100 units before entering available stock. |
| **F19.3** | **Frontend Automated Component & E2E Tests** | Phase 1.5 | **L (Large)** | Configure React Testing Library / Playwright for automated browser testing of the volunteer and admin portal workflows. (Main frontend and kiosk terminal currently verified via production builds). |
| **F20.2** | **Automated Database Backup & Restore Scripting** | Operations | **S (Small)** | Add a standalone CLI script (`npm run backup`) wrapping `mongodump` and `mongorestore` with Gzip compression and S3 / local rotation. |

---

## 3. Verification Summary

1. **Backend Test Suite:**
   - Command: `npx vitest run` (inside `backend`)
   - Result: **4 passed (4 test files), 33 passed (33 tests), 0 failed**
   - Execution Time: **8.40s**
   - Environment: 100% Hermetic In-Memory MongoDB (`mongodb-memory-server`) with zero external network dependencies.
2. **Main Frontend & Kiosk App Build:**
   - Command: `npm run build`
   - Result: **Built successfully in 5.31s** (`dist/index.html`, `dist/assets/index-*.js`, `dist/assets/index-*.css`).
3. **Git Commit History:**
   - 11 atomic conventional commits created sequentially on `fix/phase1-audit`.
