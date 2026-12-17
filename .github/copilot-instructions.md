# Project-Wide Engineering Rules: Dabus Simulator Monorepo

## 1. System Overview & Purpose
This repository (`dabus-simulator`) is a **single-process local simulator** for the Dabus integration API and background job scheduler, running on **`http://127.0.0.1:4000`**.
It replaces external mock services (Beeceptor / Mockoon) by hosting:
1. **Dabus OpenAPI REST Endpoints** (`/oauth2/token` and `/v1/commercetools/[systemCode]/...`) backed by PostgreSQL via Drizzle ORM.
2. **Background Cron & Job Worker (`pg-boss`)** booted inside the same Node.js process via Next.js's built-in `src/instrumentation.ts` hook.
3. **Local Admin Web Dashboard** (`http://127.0.0.1:4000`) for inspecting persisted entities, observing `pg-boss` job executions, and manually triggering sync jobs.

Our external **commercetools Connect (`event` & `service`)** apps and **Merchant Center Custom Application (`dabus-jobs`)** connect to this simulator without storing any state on commercetools.

---

## 2. Monorepo Directory Organization
```text
dabus-simulator/
├── .github/
│   ├── copilot-instructions.md          # Project-wide rules (this file)
│   └── instructions/
│       ├── backend.instructions.md      # Rules for Claude Sonnet 5.5 (Architect & Backend)
│       └── frontend.instructions.md     # Rules for MAI Code 2 (Frontend Engineer)
├── HANDOFF.md                           # Cross-agent contract & task handoff ledger
├── docker-compose.yml                   # Single-process web+worker container (127.0.0.1:4000) + postgres:16-alpine
├── Dockerfile                           # Multi-stage Next.js standalone build
├── package.json                         # Workspace root
├── packages/
│   ├── shared/                          # Shared TypeScript DTOs & Zod schemas (contract between agents)
│   ├── db/                              # Drizzle ORM schema, connection pool, migrations & seed script
│   └── worker/                          # pg-boss job definitions, cron schedules & sync handlers
└── apps/
    └── web/                             # Next.js App Router (output: 'standalone')
```

---

## 3. Multi-Agent Division of Responsibilities & Handoff Protocol

* **Claude Sonnet 5.5 — Architect & Backend Engineer:**
  * Owns `packages/shared/**`, `packages/db/**`, `packages/worker/**`, `apps/web/src/instrumentation.ts`, `apps/web/src/app/api/**`, `next.config.ts`, `Dockerfile`, and `docker-compose.yml`.
  * Defines all database schemas, `pg-boss` jobs, Dabus OpenAPI routes, and shared TypeScript DTOs in `packages/shared/src/types.ts`.
* **MAI Code 2 — Frontend Engineer:**
  * Owns `apps/web/src/app/(dashboard)/**`, `apps/web/src/components/**`, and frontend styling/state hooks.
  * Builds the local Admin Dashboard UI strictly against the TypeScript contracts exported in `packages/shared/src/types.ts`.
* **Strict Handoff Rule (`HANDOFF.md`):**
  * Neither agent may modify files outside its owned directories without recording the change in `HANDOFF.md`.
  * Whenever a backend endpoint or DTO is added/updated, Claude Sonnet 5.5 MUST update `packages/shared/src/types.ts` and `HANDOFF.md` before handing off to MAI Code 2.

---

## 4. Universal Coding & Runtime Guardrails
* **TypeScript:** Strict mode (`"strict": true`) enabled across all workspaces; avoid `any`.
* **Single-Process Runtime:** The Next.js container runs in `output: 'standalone'` mode on port `4000` (`127.0.0.1:4000`). Do not introduce a separate worker container or Redis dependency—`pg-boss` uses the shared PostgreSQL instance.
* **Verification:** All changes must pass `npm run typecheck` and `npm run build` across workspaces before marking a task complete in `HANDOFF.md`.
