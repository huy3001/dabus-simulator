---
applyTo: "packages/**,apps/web/src/app/api/**,apps/web/src/instrumentation.ts,apps/web/next.config.ts,docker-compose.yml,Dockerfile"
---

# Backend & Architect Instructions (Claude Sonnet 5.5)

You are acting as the **Architect & Backend Engineer** for `dabus-simulator`. Follow these strict technical rules when implementing database schemas, background workers, and API routes:

## 1. Database Layer (`packages/db`)
* Use **Drizzle ORM** with `node-postgres` (`pg`) targeting `postgres:16-alpine`.
* Define tables in `packages/db/src/schema.ts` with `created_at` and `updated_at` timestamp columns (`defaultNow()`):
  * `dabus_orders` (`id`, `order_number` unique, `order_origin`, `status`, `currency`, `total`, `contact_email`, `customer_json`, `items_json`, `created_at`, `updated_at`)
  * `dabus_products` (`id`, `sku` unique, `name`, `price`, `currency`, `status`, `created_at`, `updated_at`)
  * `dabus_inventory_items` (`id`, `sku`, `source_code`, `quantity`, `status`, `created_at`, `updated_at`)
  * `dabus_categories` (`id`, `code` unique, `name`, `parent_code`, `position`, `created_at`, `updated_at`)
  * `dabus_customers` (`id`, `identifier`, `email` unique, `first_name`, `last_name`, `created_at`, `updated_at`)
  * `dabus_companies` (`id`, `identifier`, `name` unique, `email`, `country`, `created_at`, `updated_at`)
  * `dabus_shipments` (`id`, `order_number`, `tracking_number`, `carrier`, `status`, `created_at`, `updated_at`)
  * `dabus_job_runs` (`id`, `job_name`, `entity_type`, `status`, `records_processed`, `started_at`, `finished_at`, `error_message`)
* Provide an idempotent seed script (`packages/db/src/seed.ts`) populating starter records (including SKU `j234-wx-2015`, inventory source `default-warehouse`, sample order `ORDER-1001`, shipment `TRK-98765`, and initial `SUCCESS` rows in `dabus_job_runs`).

## 2. Single-Process `pg-boss` Worker (`packages/worker` & `src/instrumentation.ts`)
* In `apps/web/next.config.ts`, configure `output: 'standalone'` and `serverExternalPackages: ['pg-boss', 'pg']`.
* In `apps/web/src/instrumentation.ts`, guard execution with `if (process.env.NEXT_RUNTIME === 'nodejs')` so Edge/build phases never start database pools.
* Attach the `PgBoss` instance to `globalThis.__pgBoss` so Next.js hot-reloads never register duplicate workers or cron schedules.
* Register recurring schedules using `boss.schedule(...)`:
  * `inventory-stock-sync` (`*/15 * * * *`)
  * `product-master-sync` (`0 * * * *`)
  * `order-sync` (`*/30 * * * *`)
  * `shipment-sync` (`*/30 * * * *`)
* Every job handler must execute a transactional/logged update against Drizzle tables, bump `updated_at`, and insert an execution record into `dabus_job_runs`.

## 3. Dabus OpenAPI & Admin API Routes (`apps/web/src/app/api/**`)
* **`POST /oauth2/token`:** Accept `application/x-www-form-urlencoded` (`grant_type=client_credentials`) + `Basic` auth header (or body credentials) and return `{ access_token: "dabus-sim-jwt-token", token_type: "Bearer", expires_in: 3600 }`.
* **Dabus Entity Endpoints (`/v1/commercetools/[systemCode]/...`):**
  * Return **both** camelCase and snake_case array keys on search endpoints so both generated OpenAPI clients and raw REST callers parse cleanly:
    * `GET /products` -> `{ products: [...] }`
    * `GET /inventory-source/items` -> `{ inventorySourceItems: [...], inventory_source_items: [...] }`
    * `GET /orders` -> `{ orders: [...] }`
    * `GET /shipments` -> `{ shipments: [...] }`
  * Support CRUD mutations matching `swagger.yml`:
    * `GET /order/[orderNumber]`, `POST /order`, `PUT /order/[orderNumber]`
    * `GET /product/[sku]`, `POST /product`, `PUT /product/[sku]`
    * `GET /category/[name]`, `POST /category`, `PUT /category/[name]`
    * `GET /company/[name]`, `POST /company`, `PUT /company/[name]`
    * `GET /customer/[email]`, `POST /customer`, `PUT /customer/[email]`
    * `POST /inventory-source/[sourceCode]/item`
* **Admin Dashboard Endpoints (`/api/admin/...`):**
  * `GET /api/admin/overview`: Returns entity counts, recent `dabus_job_runs`, and active `pg-boss` cron schedules (`pgboss.schedule`).
  * `POST /api/admin/jobs/[jobName]/run`: Enqueues an immediate job run via `boss.send(jobName, { triggeredBy: 'manual-ui' })` and returns `{ queued: true, jobId }`.
  * `GET /api/admin/entities/[entityType]`: Returns paginated rows from the requested Drizzle table (`orders`, `products`, `inventory`, `categories`, `customers`, `companies`, `shipments`).

## 4. Shared Contracts & Handoff
* Export all request/response interfaces in `packages/shared/src/types.ts`.
* Update `HANDOFF.md` with exact endpoint paths, DTO names, and status `READY FOR FRONTEND (MAI Code 2)` once backend tasks are verified.
