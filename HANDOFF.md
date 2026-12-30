# Multi-Agent Handoff Ledger (`dabus-simulator`)

## 1. Current Status
* **Active Phase:** `COMPLETE`
* **Backend Status:** `READY FOR FRONTEND (MAI Code 2)` → consumed; verified against live PostgreSQL + `pg-boss` (see §5)
* **Frontend Status:** `COMPLETE`
* **Current Owner:** `None (all phases done)`
* **Previous Owner:** `MAI Code 2 (Frontend Engineer)` ← `Claude Sonnet 5.5 (Architect & Backend Engineer)`
* **Target Runtime:** Single-process Next.js Standalone + Drizzle ORM + `pg-boss` (`http://127.0.0.1:4000`)

---

## 2. Agent Task Checklist

### Phase 1: Architect & Backend (`Claude Sonnet 5.5`)
- [x] Initialize monorepo workspaces (`packages/shared`, `packages/db`, `packages/worker`, `apps/web`)
- [x] Configure `docker-compose.yml` (`postgres:16-alpine` + `web` bound to `127.0.0.1:4000:4000`) and `Dockerfile`
- [x] Define Drizzle ORM schema (`packages/db/src/schema.ts`) and seed script (`packages/db/src/seed.ts`)
- [x] Implement `pg-boss` singleton & recurring cron workers (`packages/worker` + `apps/web/src/instrumentation.ts`)
- [x] Implement Dabus OpenAPI routes (`/oauth2/token` & `/v1/commercetools/[systemCode]/...`)
- [x] Implement Admin Dashboard API routes (`/api/admin/overview`, `/api/admin/jobs`, `/api/admin/jobs/[jobName]/run`, `/api/admin/entities/[entityType]`)
- [x] Export all DTOs in `packages/shared/src/types.ts` and document below

### Phase 2: Frontend Dashboard (`MAI Code 2`)
- [x] Build Top Status Header & Entity Count KPI Cards (`apps/web/src/app/(dashboard)/page.tsx` → `components/Dashboard.tsx`, `StatusHeader.tsx`, `KpiCards.tsx`)
- [x] Build `pg-boss` Scheduled Cron Jobs table with `"Run Now"` trigger buttons (`SchedulesTable.tsx`)
- [x] Build Recent `dabus_job_runs` Execution History table (`JobRunsTable.tsx`)
- [x] Build Persisted Entity Inspector tabs (`EntityInspector.tsx`)
- [x] Verify `npm run typecheck` and `npm run build` pass cleanly

### Phase 3: Eight-Domain Expansion (Completed)
- [x] Add persisted `attributes` and `inventory-sources` schemas, migration, starter rows, and job-run seeds
- [x] Add Dabus search/upsert routes for attributes and inventory sources, plus inventory item PUT
- [x] Register and implement all eight requested `pg-boss` jobs
- [x] Extend admin counts/entity inspector contracts and UI for the two new domains

---

## 3. Finalized Backend API Contracts (Updated by Claude Sonnet 5.5)

### Shared DTOs (`packages/shared/src/types.ts`)
Client components should import types from `@dabus-simulator/shared/types` (no Zod in the client bundle).

* Constants: `ENTITY_TYPES`, `JOB_NAMES`, `JOB_DEFINITIONS`
* `EntityType` includes `'attributes'` and `'inventory-sources'` in addition to the original entity types
* `JobName` includes `order-sync`, `category-sync`, `company-sync`, `customer-sync`, `product-master-sync`, `attribute-sync`, `inventory-source-sync`, `inventory-stock-sync`, and `shipment-sync`
* `AdminOverviewResponse` — `{ baseUrl, generatedAt, health: HealthStatusDto, counts: EntityCounts, schedules: ScheduledCronJobDto[], recentJobRuns: DabusJobRunDto[] }`
* `AdminJobsResponse` — `{ schedules: ScheduledCronJobDto[]; runs: DabusJobRunDto[] }`
* `DabusJobRunDto` — `{ id, jobName, entityType, status, recordsProcessed, startedAt, finishedAt | null, errorMessage | null }` (ISO strings)
* `ScheduledCronJobDto` — `{ jobName, entityType, cron, description, timezone, nextRunAt | null, lastRunAt | null, registered }`
* `HealthStatusDto` — `{ database: 'up'|'down', pgBoss: 'up'|'down', message? }`
* `EntityCounts` — counts for all entity domains, including `attributes`, camelCase `inventorySources`, and `shipments`
* `RunJobResponse` — `{ queued: boolean; jobId: string | null }`
* `EntityListResponse<T>` — `{ entityType, items: T[], total, page, pageSize }`
* `EntityRowDtoMap` — per-entity row DTOs, including `AttributeRowDto` and `InventorySourceRowDto`; camelCase, ISO timestamps
* `CompanyRowDto` — includes company `status` and parsed B2B `associates` (`email`, `customer_id`, `roles`)
* `ApiErrorResponse` — `{ error: string; message?: string }` (returned with 4xx/5xx)
* `DabusDeleteResponse` — `{ deleted: true, identifier: string }`
* Dabus wire DTOs (snake_case): `DabusProduct`, `DabusOrder`, `DabusCategory`, `DabusCustomer`, `DabusCompany`, `DabusInventorySourceItem`, `DabusShipment`, `DabusDeltaQuery`, `OAuthTokenResponse`
* Company wire payloads persist and return `status` and `associates` for `POST /company`, `PUT /company/[name]`, and `GET /companies`.

### Admin Endpoints (Consumed by MAI Code 2)

| Method | Path | Request / Query | Response DTO |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/overview` | — | `AdminOverviewResponse` (`503 ApiErrorResponse` if DB is down) |
| `GET` | `/api/admin/jobs` | `?limit=50` (max 200) | `AdminJobsResponse` |
| `POST` | `/api/admin/jobs/[jobName]/run` | — | `RunJobResponse` (`404` unknown job, `503` enqueue failure) |
| `GET` | `/api/admin/entities/[entityType]` | `?page=1&pageSize=20` (max 100) | `EntityListResponse<EntityRowDtoMap[T]>` (`404` unknown type) |

Notes:
* `POST .../run` only **enqueues** the job; the run row appears in `dabus_job_runs` within ~2–5 seconds (`RUNNING` → `SUCCESS`/`FAILED`). Re-fetch `/api/admin/overview` or `/api/admin/jobs` after a short delay.
* Entity lists are ordered by `updatedAt` descending.

### Dabus OpenAPI Simulator Endpoints (Consumed by commercetools Connect)

Public paths are rewritten (`next.config.ts`) to `/api/oauth2/token` and `/api/dabus/[systemCode]/...`. `systemCode` is accepted but ignored (single tenant). Any bearer token is accepted.
Search endpoints accept `delta[updatedFrom]`, `delta[updatedTo]`, `delta[pageNumber]`, `delta[pageSize]` (max 100, default 100). Every document carries snake_case keys plus camelCase aliases (`updated_at` + `updatedAt`).

| Method | Path | Purpose |
| :--- | :--- | :--- |
| `POST` | `/oauth2/token` | Cognito `client_credentials` token mock → `{ access_token: "dabus-sim-jwt-token", token_type: "Bearer", expires_in: 3600 }` |
| `GET` | `/v1/commercetools/[systemCode]/products` | → `{ products: [...] }` |
| `GET` | `/v1/commercetools/[systemCode]/inventory-source/items` | → `{ inventorySourceItems: [...], inventory_source_items: [...] }` |
| `GET` | `/v1/commercetools/[systemCode]/orders` | → `{ orders: [...] }` (also `?order_origin=&status=`) |
| `GET` | `/v1/commercetools/[systemCode]/shipments` | → `{ shipments: [...] }` |
| `POST` | `/v1/commercetools/[systemCode]/shipment` | Upsert by `track_number` and persist shipment items |
| `GET / PUT` | `/v1/commercetools/[systemCode]/shipment/[trackingNumber]` | Fetch or update carrier, status, and items (`404 { message: 'Shipment not found' }`) |
| `GET` | `/v1/commercetools/[systemCode]/categories` \| `companies` \| `customers` | → `{ categories \| companies \| customers: [...] }` |
| `POST` | `/v1/commercetools/[systemCode]/order` \| `product` \| `category` \| `company` \| `customer` | Upsert (create or replace) — returns the document |
| `GET` | `/v1/commercetools/[systemCode]/attributes` \| `/inventory-sources` | Search persisted attributes or inventory sources |
| `POST` | `/v1/commercetools/[systemCode]/attribute` \| `/inventory-source` | Upsert an attribute or inventory source |
| `GET / PUT` | `/order/[orderNumber]` \| `/product/[sku]` \| `/category/[name]` \| `/company/[name]` \| `/customer/[email]` | Fetch / partial update (`404` if missing; PUT merges the body over the stored document) |
| `GET / PUT` | `/attribute/[code]` \| `/inventory-source/[sourceCode]` | Fetch / partial update |
| `GET / PUT` | `/inventory-source/[sourceCode]/item/[sku]` | Fetch / update an inventory entry |
| `DELETE` | `/v1/commercetools/[systemCode]/product/[sku]` \| `/category/[name]` \| `/company/[name]` \| `/customer/[email]` \| `/inventory-source/[sourceCode]` \| `/inventory-source/[sourceCode]/item/[sku]` \| `/order/[orderNumber]` | Delete persisted Dabus records (`200 { deleted: true, identifier }`, `404 { message: 'Resource not found' }`) |
| `POST` | `/v1/commercetools/[systemCode]/inventory-source/[sourceCode]/item` | Inventory entry upsert |
| `POST` | `/v1/commercetools/[systemCode]/inventory-source/[sourceCode]/items` | Bulk upsert (`{ inventory_source_items: [...] }`) |

Errors: `{ error, message }` with `400` (validation), `404`, `500`.

### Runtime behaviour (backend)
* `apps/web/src/instrumentation.ts` (`NEXT_RUNTIME === 'nodejs'`): runs `bootstrapDatabase()` (creates/applies schema upgrades, including push-managed company columns, seeds if empty), then `startBoss()` which stores the instance on `globalThis.__pgBoss`.
* Cron schedules: `order-sync` `*/15 * * * *`, `category-sync` `*/30 * * * *`, `company-sync` `*/30 * * * *`, `customer-sync` `*/30 * * * *`, `product-master-sync` `0 * * * *`, `attribute-sync` `0 * * * *`, `inventory-source-sync` `*/30 * * * *`, `inventory-stock-sync` `*/15 * * * *`, and `shipment-sync` `*/30 * * * *`.
* Every job updates `updated_at` and records `RUNNING` → `SUCCESS`/`FAILED` in `dabus_job_runs`.
* Seed data includes attribute `material`, inventory source `default-warehouse`, and initial `SUCCESS` rows for all eight job names.

### Files outside the strict ownership lists (logged per the handoff rule)
* `apps/web/src/lib/**` (Dabus router/resources and admin query helpers) — backend-owned, server-only; frontend must not import it.
* `apps/web/src/app/layout.tsx`, `apps/web/src/app/globals.css`, `apps/web/postcss.config.mjs`, `apps/web/tsconfig.json` — created by Claude to make the app buildable; MAI Code 2 may edit `layout.tsx` / `globals.css`.
* Root `package.json`, `tsconfig.base.json`, `.gitignore`, `.dockerignore`, `.env.example` — workspace scaffolding.
* Host Postgres port is **5440** (`127.0.0.1:5440 -> 5432`) because 5432–5434 are commonly occupied locally. Inside compose the DB is `postgres:5432`.

### Blocked / Requested Backend Changes
*(MAI Code 2: list any needed API changes here instead of editing `apps/web/src/app/api/**`.)*
* None.

---

## 4. Handoff Notes & Verification Log
* **Entry 1 (Initial Setup):** Governance files and handoff ledger initialized.
* **Entry 2 (Backend complete):** Claude Sonnet 5.5 finished Phase 1. Status → `READY FOR FRONTEND (MAI Code 2)`.
* **Entry 3 (Frontend complete):** Dashboard implemented in `apps/web/src/components/**` + `(dashboard)/page.tsx`; client code imports types only from `@dabus-simulator/shared/types` and talks to `/api/admin/*`. No backend change requests. Status → `COMPLETE`.
* **Entry 4 (Frontend re-check by MAI Code 2):** Audited Phase 2 against `frontend.instructions.md`, confirmed no frontend imports from DB/worker/Drizzle/`pg-boss`, and re-ran the web workspace typecheck/build. Live dashboard + all four schedules are healthy; `Run Now` was verified end to end with `product-master-sync` → `SUCCESS`.
* **Entry 5 (Eight-domain expansion complete):** Backend and frontend ownership were completed in sequence: shared DTOs/schema/jobs first, API/admin persistence second, dashboard cards/tabs last. Status → `COMPLETE`.
* **Entry 6 (Dashboard KPI and job history pagination update):** Updated KPI card containers to use a full-height flex column layout so counts align at the card bottom. Added 8-row client-side pagination to `Recent Job Executions`, raised `/api/admin/overview` recent run limit from 20 to 100, and removed the Shipments tab from `Persisted Entity Inspector`. Status → `COMPLETE`.
* **Entry 7 (Shipment CRUD persistence):** Added `items_json` to `dabus_shipments`, full shipment create/get/update endpoints, descending shipment search, and restored the Shipments inspector tab.
* **Entry 8 (Shipment operations surfaces):** Added the Shipments KPI, overview count, ninth `shipment-sync` schedule/worker, and shipment PUT upsert behavior. Status → `COMPLETE`.
* **Entry 9 (Dabus deletion support):** Added DELETE handlers for products, categories, companies, customers, inventory sources/items, and orders, including alternate identifier lookups and exact success/not-found payloads.
* **Entry 10 (Company associates persistence):** Added startup-managed `dabus_companies.status` and `associates_json`, validated company API round-tripping, parsed admin DTOs, and associate count/role badges in the Companies inspector.

## 5. Verification & Build Status

| Check | Result |
| :--- | :--- |
| `docker compose up -d postgres` | PASS (healthy on `127.0.0.1:5440`) |
| `npm run db:push` | PASS |
| `npm run db:seed` | PASS (idempotent) |
| `npm run typecheck` (all workspaces) | PASS |
| `npm run build` | PASS (`output: 'standalone'`) |
| Standalone server smoke test (`node apps/web/.next/standalone/apps/web/server.js`) | PASS — token, all list/CRUD routes, delta filter, admin overview, manual `order-sync` run → `SUCCESS` row |
| `docker compose up -d --build` (full stack, clean volume) | PASS — first boot logged `migrated=true, seeded=true`, `pg-boss` started; `http://127.0.0.1:4000` serves dashboard + API |
| Dashboard in browser | PASS — KPIs, 4 schedules, job history, entity tabs; **Run Now** queued `order-sync` and showed toast |
| MAI Code 2 Phase 2 re-check (`cd apps/web && npm run typecheck && npm run build`) | PASS |
| Live Phase 2 API flow re-check | PASS — overview reported PostgreSQL/pg-boss up and 4 schedules; `POST /api/admin/jobs/product-master-sync/run` produced `SUCCESS` with 3 records |
| Eight-domain `npm run typecheck` (all workspaces) | PASS |
| Eight-domain `npm run build` (all workspaces) | PASS |
| Upgrade bootstrap on existing `db:push` database | PASS — created both new tables and seeded missing rows without recreating existing tables |
| Expanded API smoke test | PASS — attribute POST/PUT, inventory item PUT, list aliases/timestamps, admin counts, and 8 schedules |
| Expanded worker smoke test | PASS — manual `attribute-sync` queued and completed `SUCCESS` |
| Dashboard KPI/job pagination update | PASS — `npm run typecheck` and `npm run build` completed with zero errors |
| Shipment operations surfaces | PASS — `npm run typecheck` and `npm run build` completed with zero errors |
| Dabus DELETE handlers | PASS — all-workspace `npm run typecheck` and `npm run build` completed with zero errors |
| Company associates persistence | PASS — `npm run db:push`, all-workspace `npm run typecheck`, `npm run build`, and fresh-standalone company POST/PUT/list/admin smoke test |
