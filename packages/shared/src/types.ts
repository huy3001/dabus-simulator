/**
 * Shared contracts between backend (Claude Sonnet 5.5) and frontend (MAI Code 2).
 * Pure TypeScript types + constants — safe to import from client components.
 */

// ---------------------------------------------------------------------------
// Entities & jobs
// ---------------------------------------------------------------------------

export const ENTITY_TYPES = [
  'orders',
  'products',
  'inventory',
  'attributes',
  'inventory-sources',
  'categories',
  'customers',
  'companies',
  'shipments',
] as const;

export type EntityType = (typeof ENTITY_TYPES)[number];

export const JOB_NAMES = [
  'inventory-stock-sync',
  'product-master-sync',
  'order-sync',
  'category-sync',
  'company-sync',
  'customer-sync',
  'attribute-sync',
  'inventory-source-sync',
  'shipment-sync',
] as const;

export type JobName = (typeof JOB_NAMES)[number];

export interface JobDefinition {
  jobName: JobName;
  entityType: EntityType;
  cron: string;
  description: string;
}

export const JOB_DEFINITIONS: readonly JobDefinition[] = [
  {
    jobName: 'inventory-stock-sync',
    entityType: 'inventory',
    cron: '*/15 * * * *',
    description: 'Touches inventory source items (every 15 minutes)',
  },
  {
    jobName: 'product-master-sync',
    entityType: 'products',
    cron: '0 * * * *',
    description: 'Touches product master records (hourly)',
  },
  {
    jobName: 'order-sync',
    entityType: 'orders',
    cron: '*/15 * * * *',
    description: 'Touches orders (every 15 minutes)',
  },
  {
    jobName: 'category-sync',
    entityType: 'categories',
    cron: '*/30 * * * *',
    description: 'Touches categories (every 30 minutes)',
  },
  {
    jobName: 'company-sync',
    entityType: 'companies',
    cron: '*/30 * * * *',
    description: 'Touches companies (every 30 minutes)',
  },
  {
    jobName: 'customer-sync',
    entityType: 'customers',
    cron: '*/30 * * * *',
    description: 'Touches customers (every 30 minutes)',
  },
  {
    jobName: 'attribute-sync',
    entityType: 'attributes',
    cron: '0 * * * *',
    description: 'Touches attributes (hourly)',
  },
  {
    jobName: 'inventory-source-sync',
    entityType: 'inventory-sources',
    cron: '*/30 * * * *',
    description: 'Touches inventory sources (every 30 minutes)',
  },
  {
    jobName: 'shipment-sync',
    entityType: 'shipments',
    cron: '*/30 * * * *',
    description: 'Touches shipment records (every 30 minutes)',
  },
] as const;

export type JobRunStatus = 'RUNNING' | 'SUCCESS' | 'FAILED';

// ---------------------------------------------------------------------------
// Admin API DTOs (consumed by the dashboard)
// ---------------------------------------------------------------------------

/** `dabus_job_runs` row. All timestamps are ISO-8601 strings. */
export interface DabusJobRunDto {
  id: number;
  jobName: string;
  entityType: string;
  status: JobRunStatus;
  recordsProcessed: number;
  startedAt: string;
  finishedAt: string | null;
  errorMessage: string | null;
}

/** A `pg-boss` cron schedule enriched with next/last run info. */
export interface ScheduledCronJobDto {
  jobName: JobName;
  entityType: EntityType;
  cron: string;
  description: string;
  timezone: string;
  /** Next fire time computed from the cron expression (ISO-8601) or null if unscheduled. */
  nextRunAt: string | null;
  /** Most recent `dabus_job_runs.started_at` for this job, if any. */
  lastRunAt: string | null;
  /** Whether the schedule is currently registered in `pgboss.schedule`. */
  registered: boolean;
}

export interface EntityCounts {
  orders: number;
  products: number;
  inventory: number;
  attributes: number;
  inventorySources: number;
  categories: number;
  customers: number;
  companies: number;
  shipments: number;
}

export interface HealthStatusDto {
  database: 'up' | 'down';
  pgBoss: 'up' | 'down';
  /** Optional detail when something is `down`. */
  message?: string;
}

/** `GET /api/admin/overview` */
export interface AdminOverviewResponse {
  baseUrl: string;
  generatedAt: string;
  health: HealthStatusDto;
  counts: EntityCounts;
  schedules: ScheduledCronJobDto[];
  recentJobRuns: DabusJobRunDto[];
}

/** `POST /api/admin/jobs/[jobName]/run` */
export interface RunJobResponse {
  queued: boolean;
  jobId: string | null;
}

export interface ApiErrorResponse {
  error: string;
  message?: string;
}

/** `GET /api/admin/jobs?limit=50` */
export interface AdminJobsResponse {
  schedules: ScheduledCronJobDto[];
  runs: DabusJobRunDto[];
}

/** `GET /api/admin/entities/[entityType]?page=1&pageSize=20` */
export interface EntityListResponse<T = Record<string, unknown>> {
  entityType: EntityType;
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Row shapes returned by the entity inspector endpoint (timestamps are ISO strings). */
interface BaseRowDto {
  id: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrderRowDto extends BaseRowDto {
  orderNumber: string;
  orderOrigin: string | null;
  status: string | null;
  currency: string | null;
  total: number | null;
  contactEmail: string | null;
  customer: unknown;
  items: unknown;
}

export interface ProductRowDto extends BaseRowDto {
  sku: string;
  name: string;
  price: number;
  currency: string;
  status: string;
}

export interface InventoryItemRowDto extends BaseRowDto {
  sku: string;
  sourceCode: string;
  quantity: number;
  status: number;
}

export interface AttributeRowDto extends BaseRowDto {
  code: string;
  label: string;
  type: string;
  options: Array<Record<string, unknown>>;
}

export interface InventorySourceRowDto extends BaseRowDto {
  code: string;
  name: string | null;
  description: string | null;
  email: string | null;
  contactName: string | null;
  countryId: string | null;
  regionCode: string | null;
  city: string | null;
  street: string | null;
  postcode: string | null;
  phone: string | null;
}

export interface CategoryRowDto extends BaseRowDto {
  code: string;
  name: string | null;
  parentCode: string | null;
  position: number;
}

export interface CustomerRowDto extends BaseRowDto {
  identifier: string | null;
  email: string;
  firstName: string | null;
  lastName: string | null;
}

export interface DabusCompanyAssociate {
  email: string;
  customer_id: string;
  roles: string[];
}

export interface CompanyRowDto extends BaseRowDto {
  identifier: string | null;
  name: string;
  email: string | null;
  country: string | null;
  status: string;
  associates: DabusCompanyAssociate[];
}

export interface ShipmentRowDto extends BaseRowDto {
  orderNumber: string | null;
  trackingNumber: string;
  carrier: string | null;
  status: string | null;
}

export interface EntityRowDtoMap {
  orders: OrderRowDto;
  products: ProductRowDto;
  inventory: InventoryItemRowDto;
  attributes: AttributeRowDto;
  'inventory-sources': InventorySourceRowDto;
  categories: CategoryRowDto;
  customers: CustomerRowDto;
  companies: CompanyRowDto;
  shipments: ShipmentRowDto;
}

// ---------------------------------------------------------------------------
// Dabus OpenAPI (swagger.yml) DTOs — snake_case wire format
// ---------------------------------------------------------------------------

export interface OAuthTokenResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
}

export interface DabusDeleteResponse {
  deleted: true;
  identifier: string;
}

export interface DabusTimestamps {
  created_at?: string;
  updated_at?: string;
}

export interface DabusProduct extends DabusTimestamps {
  sku: string;
  name: string;
  price: number;
  special_price?: number;
  special_from?: string;
  special_to?: string;
  qty?: number;
  currency?: string;
  status?: string;
  values?: Record<string, unknown>;
  tier_prices?: unknown[];
  medias?: unknown[];
}

export interface DabusCategory extends DabusTimestamps {
  code: string;
  name?: string | null;
  parent_code?: string | null;
  position?: number;
}

export interface DabusCustomer extends DabusTimestamps {
  identifier?: string;
  email: string;
  title?: string;
  first_name: string;
  last_name: string;
  gender?: 0 | 1 | 2 | 9;
  dob?: string;
  addresses?: unknown[];
  values?: Record<string, unknown>;
}

export interface DabusCompany extends DabusTimestamps {
  identifier?: string | null;
  name: string;
  email?: string | null;
  status: string;
  associates: DabusCompanyAssociate[];
  admin_user_email?: string | null;
  user_emails?: string[];
  city?: string;
  state?: string;
  postcode?: string;
  country?: string;
  telephone?: string;
  credit_limits?: unknown[];
  values?: Record<string, unknown>;
}

export type DabusOrderStatus =
  | 'canceled'
  | 'closed'
  | 'complete'
  | 'holded'
  | 'pending'
  | 'processing'
  | 'shipped'
  | 'returned';

export interface DabusOrder extends DabusTimestamps {
  order_number: string;
  order_origin?: string;
  status?: DabusOrderStatus;
  is_guest?: boolean;
  total?: number;
  currency?: string;
  contact_email?: string;
  customer: Record<string, unknown>;
  order_items?: Array<Record<string, unknown>>;
  addresses?: unknown[];
  payments?: unknown[];
  values?: Record<string, unknown>;
}

export interface DabusInventorySourceItem extends DabusTimestamps {
  sku: string;
  source_code: string;
  quantity?: number;
  status?: number;
}

export interface DabusAttribute extends DabusTimestamps {
  code: string;
  label: string;
  type: string;
  options: Array<Record<string, unknown>>;
}

export interface DabusInventorySource extends DabusTimestamps {
  code: string;
  name?: string | null;
  description?: string | null;
  email?: string | null;
  contact_name?: string | null;
  country_id?: string | null;
  region_code?: string | null;
  city?: string | null;
  street?: string | null;
  postcode?: string | null;
  phone?: string | null;
}

export interface DabusShipment extends DabusTimestamps {
  order_number?: string;
  carrier?: string;
  carrier_code?: string;
  carrier_url?: string;
  tracking_number?: string;
  track_number?: string;
  status?: string;
  despatch_date?: string;
  items?: unknown[];
}

/** Delta search query (`delta[updatedFrom]=...&delta[pageSize]=...`). */
export interface DabusDeltaQuery {
  updatedFrom?: string;
  updatedTo?: string;
  pageNumber?: number;
  pageSize?: number;
}
