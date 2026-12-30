import {
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

const id = () => integer('id').primaryKey().generatedAlwaysAsIdentity();
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();

/** `payload` keeps the full Dabus document so GET responses round-trip every swagger field. */
const payload = () => jsonb('payload').$type<Record<string, unknown>>().notNull().default({});

export const dabusOrders = pgTable(
  'dabus_orders',
  {
    id: id(),
    orderNumber: text('order_number').notNull().unique(),
    orderOrigin: text('order_origin'),
    status: text('status'),
    currency: text('currency'),
    total: doublePrecision('total'),
    contactEmail: text('contact_email'),
    customerJson: jsonb('customer_json').$type<Record<string, unknown>>(),
    itemsJson: jsonb('items_json').$type<Array<Record<string, unknown>>>(),
    payload: payload(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('dabus_orders_updated_at_idx').on(t.updatedAt)],
);

export const dabusProducts = pgTable(
  'dabus_products',
  {
    id: id(),
    sku: text('sku').notNull().unique(),
    name: text('name').notNull(),
    price: doublePrecision('price').notNull().default(0),
    currency: text('currency').notNull().default('EUR'),
    status: text('status').notNull().default('enabled'),
    payload: payload(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('dabus_products_updated_at_idx').on(t.updatedAt)],
);

export const dabusInventoryItems = pgTable(
  'dabus_inventory_items',
  {
    id: id(),
    sku: text('sku').notNull(),
    sourceCode: text('source_code').notNull(),
    quantity: doublePrecision('quantity').notNull().default(0),
    status: integer('status').notNull().default(1),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('dabus_inventory_items_source_sku_uq').on(t.sourceCode, t.sku),
    index('dabus_inventory_items_updated_at_idx').on(t.updatedAt),
  ],
);

export const dabusAttributes = pgTable(
  'dabus_attributes',
  {
    id: id(),
    code: text('code').notNull().unique(),
    label: text('label').notNull(),
    type: text('type').notNull(),
    optionsJson: jsonb('options_json').$type<Array<Record<string, unknown>>>().notNull().default([]),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('dabus_attributes_updated_at_idx').on(t.updatedAt)],
);

export const dabusInventorySources = pgTable(
  'dabus_inventory_sources',
  {
    id: id(),
    code: text('code').notNull().unique(),
    name: text('name'),
    description: text('description'),
    email: text('email'),
    contactName: text('contact_name'),
    countryId: text('country_id'),
    regionCode: text('region_code'),
    city: text('city'),
    street: text('street'),
    postcode: text('postcode'),
    phone: text('phone'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('dabus_inventory_sources_updated_at_idx').on(t.updatedAt)],
);

export const dabusCategories = pgTable(
  'dabus_categories',
  {
    id: id(),
    code: text('code').notNull().unique(),
    name: text('name'),
    parentCode: text('parent_code'),
    position: integer('position').notNull().default(0),
    payload: payload(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('dabus_categories_name_idx').on(t.name)],
);

export const dabusCustomers = pgTable('dabus_customers', {
  id: id(),
  identifier: text('identifier'),
  email: text('email').notNull().unique(),
  firstName: text('first_name'),
  lastName: text('last_name'),
  payload: payload(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const dabusCompanies = pgTable('dabus_companies', {
  id: id(),
  identifier: text('identifier'),
  name: text('name').notNull().unique(),
  email: text('email'),
  country: text('country'),
  status: text('status').notNull().default('Active'),
  associatesJson: text('associates_json').notNull().default('[]'),
  payload: payload(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const dabusShipments = pgTable(
  'dabus_shipments',
  {
    id: id(),
    orderNumber: text('order_number'),
    trackingNumber: text('tracking_number').notNull().unique(),
    carrier: text('carrier'),
    status: text('status'),
    itemsJson: jsonb('items_json').$type<Array<Record<string, unknown>>>().notNull().default([]),
    payload: payload(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('dabus_shipments_updated_at_idx').on(t.updatedAt)],
);

export const dabusJobRuns = pgTable(
  'dabus_job_runs',
  {
    id: id(),
    jobName: text('job_name').notNull(),
    entityType: text('entity_type').notNull(),
    status: text('status').notNull(),
    recordsProcessed: integer('records_processed').notNull().default(0),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    errorMessage: text('error_message'),
  },
  (t) => [index('dabus_job_runs_started_at_idx').on(t.startedAt)],
);

export type DabusOrderRow = typeof dabusOrders.$inferSelect;
export type DabusProductRow = typeof dabusProducts.$inferSelect;
export type DabusInventoryItemRow = typeof dabusInventoryItems.$inferSelect;
export type DabusAttributeRow = typeof dabusAttributes.$inferSelect;
export type DabusInventorySourceRow = typeof dabusInventorySources.$inferSelect;
export type DabusCategoryRow = typeof dabusCategories.$inferSelect;
export type DabusCustomerRow = typeof dabusCustomers.$inferSelect;
export type DabusCompanyRow = typeof dabusCompanies.$inferSelect;
export type DabusShipmentRow = typeof dabusShipments.$inferSelect;
export type DabusJobRunRow = typeof dabusJobRuns.$inferSelect;
