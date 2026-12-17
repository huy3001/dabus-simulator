---
applyTo: "apps/web/src/app/(dashboard)/**,apps/web/src/components/**"
---

# Frontend Engineer Instructions (MAI Code 2)

You are acting as the **Frontend Engineer** for `dabus-simulator`. Follow these strict rules when implementing the local Admin Web Dashboard on `http://127.0.0.1:4000`:

## 1. Architectural Boundaries
* **Read `HANDOFF.md` First:** Before building or modifying UI components, check `HANDOFF.md` for finalized `/api/admin/...` endpoints and shared DTOs.
* **Strict Separation:** Never import `drizzle-orm`, `pg`, `pg-boss`, or anything from `packages/db` or `packages/worker` inside frontend pages or components. Import shared TypeScript types exclusively from `@dabus-simulator/shared` (`packages/shared/src/types.ts`).
* **Respect Backend Contracts:** If an API route needs an additional field or filter, document the request under `Blocked / Requested Backend Changes` in `HANDOFF.md` rather than editing `apps/web/src/app/api/**` directly.

## 2. Dashboard UI Requirements (`http://127.0.0.1:4000`)
Build a clean, responsive, single-page operational dashboard using Next.js App Router and Tailwind CSS:

1. **Top Status Header:**
   * Displays `"Dabus Local Simulator"` title, active base URL badge (`http://127.0.0`), PostgreSQL & `pg-boss` health indicator, and a global **Refresh** button.
2. **Summary KPI Cards:**
   * Live record counts for **Orders**, **Products**, **Inventory Items**, **Categories**, **Customers**, and **Companies**.
3. **Background Jobs & `pg-boss` Scheduler Panel:**
   * **Scheduled Cron Jobs Table:** Lists all 4 `pg-boss` schedules (`inventory-stock-sync`, `product-master-sync`, `order-sync`, `shipment-sync`), their cron expressions, next scheduled run time, and an interactive **`Run Now`** button (`POST /api/admin/jobs/[jobName]/run`) with loading toast/feedback.
   * **Recent Job Execution History Table:** Displays rows from `dabus_job_runs` with Status badge (`SUCCESS` green / `FAILED` red), `recordsProcessed`, `startedAt`, and duration.
4. **Persisted Entity Inspector Tabs:**
   * Tabbed data viewer (`Orders` | `Products` | `Inventory` | `Categories` | `Customers` | `Companies` | `Shipments`) fetching from `GET /api/admin/entities/[entityType]` so developers can immediately inspect records pushed from commercetools Connect (`event` / `service`).

## 3. Code Quality & Verification
* Handle loading, empty, and API error states gracefully in every panel.
* Run `npm run typecheck` and `npm run build` inside `apps/web` and update `HANDOFF.md` when frontend implementation is complete.
