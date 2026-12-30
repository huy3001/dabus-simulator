import { and, asc, desc, eq, gte, lte, or, sql, type SQL } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import {
  dabusAttributes,
  dabusCategories,
  dabusCompanies,
  dabusCustomers,
  dabusInventoryItems,
  dabusInventorySources,
  dabusOrders,
  dabusProducts,
  dabusShipments,
  getDb,
  type DabusAttributeRow,
  type DabusCategoryRow,
  type DabusCompanyRow,
  type DabusCustomerRow,
  type DabusInventoryItemRow,
  type DabusInventorySourceRow,
  type DabusOrderRow,
  type DabusProductRow,
  type DabusShipmentRow,
} from '@dabus-simulator/db';
import {
  attributeSchema,
  categorySchema,
  companyAssociatesSchema,
  companySchema,
  customerSchema,
  inventorySourceItemSchema,
  inventorySourceSchema,
  orderSchema,
  productSchema,
  shipmentSchema,
  shipmentUpdateSchema,
} from '@dabus-simulator/shared';
import { compact, type Delta } from './http';

export type Doc = Record<string, unknown>;

/** A Dabus REST resource: search (plural), get/create/update (singular). */
export interface Resource {
  search(delta: Delta, params: URLSearchParams): Promise<Doc[]>;
  get(key: string): Promise<Doc | null>;
  create(body: unknown): Promise<Doc>;
  update(key: string, body: unknown): Promise<Doc | null>;
  remove?(key: string): Promise<boolean>;
}

const iso = (d: Date) => d.toISOString();
const timestamps = (r: { createdAt: Date; updatedAt: Date }) => ({
  created_at: iso(r.createdAt),
  updated_at: iso(r.updatedAt),
});

function deltaWhere(updatedAt: AnyPgColumn, d: Delta, extra?: SQL): SQL | undefined {
  return and(
    d.updatedFrom ? gte(updatedAt, d.updatedFrom) : undefined,
    d.updatedTo ? lte(updatedAt, d.updatedTo) : undefined,
    extra,
  );
}

const offsetOf = (d: Delta) => (d.page - 1) * d.pageSize;

// --- Products --------------------------------------------------------------

const toProduct = (r: DabusProductRow): Doc => ({
  ...r.payload,
  sku: r.sku,
  name: r.name,
  price: r.price,
  currency: r.currency,
  status: r.status,
  ...timestamps(r),
});

async function saveProduct(raw: unknown): Promise<Doc> {
  const { sku, name, price, currency, status, created_at, updated_at, ...rest } = productSchema.parse(raw);
  const values = {
    sku,
    name,
    price,
    ...(currency ? { currency } : {}),
    ...(status ? { status } : {}),
    payload: rest as Doc,
  };
  const [row] = await getDb()
    .insert(dabusProducts)
    .values(values)
    .onConflictDoUpdate({ target: dabusProducts.sku, set: { ...values, updatedAt: sql`now()` } })
    .returning();
  return toProduct(row!);
}

export const products: Resource = {
  async search(d) {
    const rows = await getDb()
      .select()
      .from(dabusProducts)
      .where(deltaWhere(dabusProducts.updatedAt, d))
      .orderBy(asc(dabusProducts.updatedAt), asc(dabusProducts.id))
      .limit(d.pageSize)
      .offset(offsetOf(d));
    return rows.map(toProduct);
  },
  async get(sku) {
    const [row] = await getDb().select().from(dabusProducts).where(eq(dabusProducts.sku, sku));
    return row ? toProduct(row) : null;
  },
  create: saveProduct,
  async update(sku, body) {
    const existing = await products.get(sku);
    return existing ? saveProduct({ ...existing, ...(body as Doc), sku }) : null;
  },
  async remove(sku) {
    const rows = await getDb()
      .delete(dabusProducts)
      .where(eq(dabusProducts.sku, sku))
      .returning({ id: dabusProducts.id });
    return rows.length > 0;
  },
};

// --- Orders ----------------------------------------------------------------

const toOrder = (r: DabusOrderRow): Doc => ({
  ...r.payload,
  ...compact({
    order_number: r.orderNumber,
    order_origin: r.orderOrigin,
    status: r.status,
    currency: r.currency,
    total: r.total,
    contact_email: r.contactEmail,
  }),
  customer: r.customerJson ?? {},
  order_items: r.itemsJson ?? [],
  ...timestamps(r),
});

async function saveOrder(raw: unknown): Promise<Doc> {
  const {
    order_number,
    order_origin,
    status,
    currency,
    total,
    contact_email,
    customer,
    order_items,
    created_at,
    updated_at,
    ...rest
  } = orderSchema.parse(raw);
  const values = {
    orderNumber: order_number,
    orderOrigin: order_origin ?? null,
    status: status ?? null,
    currency: currency ?? null,
    total: total ?? null,
    contactEmail: contact_email ?? null,
    customerJson: customer,
    itemsJson: order_items ?? null,
    payload: rest as Doc,
  };
  const [row] = await getDb()
    .insert(dabusOrders)
    .values(values)
    .onConflictDoUpdate({ target: dabusOrders.orderNumber, set: { ...values, updatedAt: sql`now()` } })
    .returning();
  return toOrder(row!);
}

export const orders: Resource = {
  async search(d, params) {
    const origin = params.get('order_origin');
    const status = params.get('status');
    const rows = await getDb()
      .select()
      .from(dabusOrders)
      .where(
        deltaWhere(
          dabusOrders.updatedAt,
          d,
          and(
            origin ? eq(dabusOrders.orderOrigin, origin) : undefined,
            status ? eq(dabusOrders.status, status) : undefined,
          ),
        ),
      )
      .orderBy(asc(dabusOrders.updatedAt), asc(dabusOrders.id))
      .limit(d.pageSize)
      .offset(offsetOf(d));
    return rows.map(toOrder);
  },
  async get(orderNumber) {
    const [row] = await getDb().select().from(dabusOrders).where(eq(dabusOrders.orderNumber, orderNumber));
    return row ? toOrder(row) : null;
  },
  create: saveOrder,
  async update(orderNumber, body) {
    const existing = await orders.get(orderNumber);
    return existing ? saveOrder({ ...existing, ...(body as Doc), order_number: orderNumber }) : null;
  },
  async remove(orderNumber) {
    const rows = await getDb()
      .delete(dabusOrders)
      .where(eq(dabusOrders.orderNumber, orderNumber))
      .returning({ id: dabusOrders.id });
    return rows.length > 0;
  },
};

// --- Categories ------------------------------------------------------------

const toCategory = (r: DabusCategoryRow): Doc => ({
  ...r.payload,
  ...compact({ code: r.code, name: r.name, parent_code: r.parentCode }),
  position: r.position,
  ...timestamps(r),
});

async function saveCategory(raw: unknown): Promise<Doc> {
  const { code, name, parent_code, position, created_at, updated_at, ...rest } = categorySchema.parse(raw);
  const values = {
    code,
    name: name ?? null,
    parentCode: parent_code ?? null,
    position: position ?? 0,
    payload: rest as Doc,
  };
  const [row] = await getDb()
    .insert(dabusCategories)
    .values(values)
    .onConflictDoUpdate({ target: dabusCategories.code, set: { ...values, updatedAt: sql`now()` } })
    .returning();
  return toCategory(row!);
}

async function findCategory(name: string): Promise<DabusCategoryRow | undefined> {
  const [row] = await getDb()
    .select()
    .from(dabusCategories)
    .where(or(eq(dabusCategories.name, name), eq(dabusCategories.code, name)))
    .limit(1);
  return row;
}

export const categories: Resource = {
  async search(d) {
    const rows = await getDb()
      .select()
      .from(dabusCategories)
      .where(deltaWhere(dabusCategories.updatedAt, d))
      .orderBy(asc(dabusCategories.updatedAt), asc(dabusCategories.id))
      .limit(d.pageSize)
      .offset(offsetOf(d));
    return rows.map(toCategory);
  },
  async get(name) {
    const row = await findCategory(name);
    return row ? toCategory(row) : null;
  },
  create: saveCategory,
  async update(name, body) {
    const existing = await findCategory(name);
    if (!existing) return null;
    return saveCategory({ ...toCategory(existing), ...(body as Doc), code: existing.code });
  },
  async remove(name) {
    const rows = await getDb()
      .delete(dabusCategories)
      .where(or(eq(dabusCategories.name, name), eq(dabusCategories.code, name)))
      .returning({ id: dabusCategories.id });
    return rows.length > 0;
  },
};

// --- Companies -------------------------------------------------------------

const toCompany = (r: DabusCompanyRow): Doc => ({
  ...r.payload,
  ...compact({
    identifier: r.identifier,
    name: r.name,
    email: r.email,
    country: r.country,
    status: r.status,
  }),
  associates: companyAssociatesSchema.parse(JSON.parse(r.associatesJson)),
  ...timestamps(r),
});

async function saveCompany(raw: unknown): Promise<Doc> {
  const { name, identifier, email, country, status, associates, created_at, updated_at, ...rest } =
    companySchema.parse(raw);
  const values = {
    name,
    identifier: identifier ?? null,
    email: email ?? null,
    country: country ?? null,
    status,
    associatesJson: JSON.stringify(associates),
    payload: rest as Doc,
  };
  const [row] = await getDb()
    .insert(dabusCompanies)
    .values(values)
    .onConflictDoUpdate({ target: dabusCompanies.name, set: { ...values, updatedAt: sql`now()` } })
    .returning();
  return toCompany(row!);
}

export const companies: Resource = {
  async search(d) {
    const rows = await getDb()
      .select()
      .from(dabusCompanies)
      .where(deltaWhere(dabusCompanies.updatedAt, d))
      .orderBy(asc(dabusCompanies.updatedAt), asc(dabusCompanies.id))
      .limit(d.pageSize)
      .offset(offsetOf(d));
    return rows.map(toCompany);
  },
  async get(name) {
    const [row] = await getDb().select().from(dabusCompanies).where(eq(dabusCompanies.name, name));
    return row ? toCompany(row) : null;
  },
  create: saveCompany,
  async update(name, body) {
    const existing = await companies.get(name);
    return existing ? saveCompany({ ...existing, ...(body as Doc), name }) : null;
  },
  async remove(name) {
    const rows = await getDb()
      .delete(dabusCompanies)
      .where(or(eq(dabusCompanies.identifier, name), eq(dabusCompanies.name, name)))
      .returning({ id: dabusCompanies.id });
    return rows.length > 0;
  },
};

// --- Customers -------------------------------------------------------------

const toCustomer = (r: DabusCustomerRow): Doc => ({
  ...r.payload,
  ...compact({ identifier: r.identifier, email: r.email, first_name: r.firstName, last_name: r.lastName }),
  ...timestamps(r),
});

async function saveCustomer(raw: unknown): Promise<Doc> {
  const { email, first_name, last_name, identifier, created_at, updated_at, ...rest } =
    customerSchema.parse(raw);
  const values = {
    email,
    firstName: first_name,
    lastName: last_name,
    identifier: identifier ?? null,
    payload: rest as Doc,
  };
  const [row] = await getDb()
    .insert(dabusCustomers)
    .values(values)
    .onConflictDoUpdate({ target: dabusCustomers.email, set: { ...values, updatedAt: sql`now()` } })
    .returning();
  return toCustomer(row!);
}

export const customers: Resource = {
  async search(d) {
    const rows = await getDb()
      .select()
      .from(dabusCustomers)
      .where(deltaWhere(dabusCustomers.updatedAt, d))
      .orderBy(asc(dabusCustomers.updatedAt), asc(dabusCustomers.id))
      .limit(d.pageSize)
      .offset(offsetOf(d));
    return rows.map(toCustomer);
  },
  async get(email) {
    const [row] = await getDb().select().from(dabusCustomers).where(eq(dabusCustomers.email, email));
    return row ? toCustomer(row) : null;
  },
  create: saveCustomer,
  async update(email, body) {
    const existing = await customers.get(email);
    return existing ? saveCustomer({ ...existing, ...(body as Doc), email }) : null;
  },
  async remove(email) {
    const rows = await getDb()
      .delete(dabusCustomers)
      .where(or(eq(dabusCustomers.email, email), eq(dabusCustomers.identifier, email)))
      .returning({ id: dabusCustomers.id });
    return rows.length > 0;
  },
};

// --- Attributes ------------------------------------------------------------

const toAttribute = (r: DabusAttributeRow): Doc => ({
  code: r.code,
  label: r.label,
  type: r.type,
  options: r.optionsJson,
  ...timestamps(r),
});

async function saveAttribute(raw: unknown): Promise<Doc> {
  const { code, label, type, options } = attributeSchema.parse(raw);
  const values = { code, label, type, optionsJson: options };
  const [row] = await getDb()
    .insert(dabusAttributes)
    .values(values)
    .onConflictDoUpdate({ target: dabusAttributes.code, set: { ...values, updatedAt: sql`now()` } })
    .returning();
  return toAttribute(row!);
}

export const attributes: Resource = {
  async search(d) {
    const rows = await getDb()
      .select()
      .from(dabusAttributes)
      .where(deltaWhere(dabusAttributes.updatedAt, d))
      .orderBy(asc(dabusAttributes.updatedAt), asc(dabusAttributes.id))
      .limit(d.pageSize)
      .offset(offsetOf(d));
    return rows.map(toAttribute);
  },
  async get(code) {
    const [row] = await getDb().select().from(dabusAttributes).where(eq(dabusAttributes.code, code));
    return row ? toAttribute(row) : null;
  },
  create: saveAttribute,
  async update(code, body) {
    const existing = await attributes.get(code);
    return existing ? saveAttribute({ ...existing, ...(body as Doc), code }) : null;
  },
};

// --- Inventory sources -----------------------------------------------------

const toInventorySource = (r: DabusInventorySourceRow): Doc => ({
  ...compact({
    code: r.code,
    name: r.name,
    description: r.description,
    email: r.email,
    contact_name: r.contactName,
    country_id: r.countryId,
    region_code: r.regionCode,
    city: r.city,
    street: r.street,
    postcode: r.postcode,
    phone: r.phone,
  }),
  ...timestamps(r),
});

async function saveInventorySource(raw: unknown): Promise<Doc> {
  const {
    code,
    name,
    description,
    email,
    contact_name,
    country_id,
    region_code,
    city,
    street,
    postcode,
    phone,
  } = inventorySourceSchema.parse(raw);
  const values = {
    code,
    name: name ?? null,
    description: description ?? null,
    email: email ?? null,
    contactName: contact_name ?? null,
    countryId: country_id ?? null,
    regionCode: region_code ?? null,
    city: city ?? null,
    street: street ?? null,
    postcode: postcode ?? null,
    phone: phone ?? null,
  };
  const [row] = await getDb()
    .insert(dabusInventorySources)
    .values(values)
    .onConflictDoUpdate({
      target: dabusInventorySources.code,
      set: { ...values, updatedAt: sql`now()` },
    })
    .returning();
  return toInventorySource(row!);
}

export const inventorySources: Resource = {
  async search(d) {
    const rows = await getDb()
      .select()
      .from(dabusInventorySources)
      .where(deltaWhere(dabusInventorySources.updatedAt, d))
      .orderBy(asc(dabusInventorySources.updatedAt), asc(dabusInventorySources.id))
      .limit(d.pageSize)
      .offset(offsetOf(d));
    return rows.map(toInventorySource);
  },
  async get(code) {
    const [row] = await getDb()
      .select()
      .from(dabusInventorySources)
      .where(eq(dabusInventorySources.code, code));
    return row ? toInventorySource(row) : null;
  },
  create: saveInventorySource,
  async update(code, body) {
    const existing = await inventorySources.get(code);
    return existing ? saveInventorySource({ ...existing, ...(body as Doc), code }) : null;
  },
  async remove(code) {
    const rows = await getDb()
      .delete(dabusInventorySources)
      .where(eq(dabusInventorySources.code, code))
      .returning({ id: dabusInventorySources.id });
    return rows.length > 0;
  },
};

// --- Inventory source items -----------------------------------------------

const toInventoryItem = (r: DabusInventoryItemRow): Doc => ({
  sku: r.sku,
  source_code: r.sourceCode,
  quantity: r.quantity,
  status: r.status,
  ...timestamps(r),
});

export async function saveInventoryItem(sourceCode: string, raw: unknown): Promise<Doc> {
  const { sku, quantity, status } = inventorySourceItemSchema.parse({
    ...(raw as Doc),
    source_code: sourceCode,
  });
  const values = {
    sku,
    sourceCode,
    quantity: quantity ?? 0,
    status: status ?? 1,
  };
  const [row] = await getDb()
    .insert(dabusInventoryItems)
    .values(values)
    .onConflictDoUpdate({
      target: [dabusInventoryItems.sourceCode, dabusInventoryItems.sku],
      set: { ...values, updatedAt: sql`now()` },
    })
    .returning();
  return toInventoryItem(row!);
}

export async function getInventoryItem(sourceCode: string, sku: string): Promise<Doc | null> {
  const [row] = await getDb()
    .select()
    .from(dabusInventoryItems)
    .where(and(eq(dabusInventoryItems.sourceCode, sourceCode), eq(dabusInventoryItems.sku, sku)));
  return row ? toInventoryItem(row) : null;
}

export async function updateInventoryItem(
  sourceCode: string,
  sku: string,
  raw: unknown,
): Promise<Doc | null> {
  const existing = await getInventoryItem(sourceCode, sku);
  return existing
    ? saveInventoryItem(sourceCode, { ...existing, ...(raw as Doc), sku, source_code: sourceCode })
    : null;
}

export async function deleteInventoryItem(sourceCode: string, sku: string): Promise<boolean> {
  const rows = await getDb()
    .delete(dabusInventoryItems)
    .where(and(eq(dabusInventoryItems.sourceCode, sourceCode), eq(dabusInventoryItems.sku, sku)))
    .returning({ id: dabusInventoryItems.id });
  return rows.length > 0;
}

export async function searchInventoryItems(d: Delta): Promise<Doc[]> {
  const rows = await getDb()
    .select()
    .from(dabusInventoryItems)
    .where(deltaWhere(dabusInventoryItems.updatedAt, d))
    .orderBy(asc(dabusInventoryItems.updatedAt), asc(dabusInventoryItems.id))
    .limit(d.pageSize)
    .offset(offsetOf(d));
  return rows.map(toInventoryItem);
}

// --- Shipments -------------------------------------------------------------

const toShipment = (r: DabusShipmentRow): Doc => ({
  ...r.payload,
  ...compact({ order_number: r.orderNumber, status: r.status }),
  carrier_code: r.carrier ?? '',
  carrier_url: r.payload.carrier_url ?? '',
  track_number: r.trackingNumber,
  items: r.itemsJson,
  ...timestamps(r),
});

function shipmentObject(raw: unknown): Doc {
  const body = (raw ?? {}) as Doc;
  const order = body.order && typeof body.order === 'object' ? (body.order as Doc) : {};
  return {
    ...body,
    order_number: body.order_number ?? body.orderNumber ?? order.order_number ?? order.orderNumber,
    carrier_code: body.carrier_code ?? body.carrierCode ?? body.carrier,
    track_number: body.track_number ?? body.tracking_number ?? body.trackingNumber,
    items: body.items ?? body.items_json ?? body.itemsJson,
  };
}

export async function saveShipment(raw: unknown): Promise<Doc> {
  const {
    order_number,
    carrier_code,
    carrier_url,
    track_number,
    status,
    despatch_date,
    items,
    orderNumber,
    carrierCode,
    carrier,
    tracking_number,
    trackingNumber,
    items_json,
    itemsJson,
    order,
    created_at,
    updated_at,
    ...rest
  } = shipmentSchema.parse(shipmentObject(raw));
  const values = {
    orderNumber: order_number ?? null,
    trackingNumber: track_number,
    carrier: carrier_code,
    status: status ?? null,
    itemsJson: items,
    payload: {
      ...rest,
      ...(carrier_url != null ? { carrier_url } : {}),
      ...(despatch_date != null ? { despatch_date } : {}),
      ...(order != null ? { order } : {}),
    } as Doc,
  };
  const [row] = await getDb()
    .insert(dabusShipments)
    .values(values)
    .onConflictDoUpdate({
      target: dabusShipments.trackingNumber,
      set: { ...values, updatedAt: sql`now()` },
    })
    .returning();
  return toShipment(row!);
}

export async function getShipment(trackingNumber: string): Promise<Doc | null> {
  const [row] = await getDb()
    .select()
    .from(dabusShipments)
    .where(eq(dabusShipments.trackingNumber, trackingNumber));
  return row ? toShipment(row) : null;
}

export async function updateShipment(trackingNumber: string, raw: unknown): Promise<Doc | null> {
  const existing = await getShipment(trackingNumber);
  const body = shipmentObject(raw);
  const parsed = shipmentUpdateSchema.parse(body);
  return saveShipment({
    ...existing,
    ...parsed,
    order_number: body.order_number ?? existing?.order_number,
    track_number: trackingNumber,
  });
}

export async function searchShipments(d: Delta): Promise<Doc[]> {
  const rows = await getDb()
    .select()
    .from(dabusShipments)
    .where(deltaWhere(dabusShipments.updatedAt, d))
    .orderBy(desc(dabusShipments.updatedAt), desc(dabusShipments.id))
    .limit(d.pageSize)
    .offset(offsetOf(d));
  return rows.map(toShipment);
}
