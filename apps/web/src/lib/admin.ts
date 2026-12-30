import { desc, sql } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import {
  dabusAttributes,
  dabusCategories,
  dabusCompanies,
  dabusCustomers,
  dabusInventoryItems,
  dabusInventorySources,
  dabusJobRuns,
  dabusOrders,
  dabusProducts,
  dabusShipments,
  getDb,
  type DabusJobRunRow,
} from '@dabus-simulator/db';
import {
  ENTITY_TYPES,
  companyAssociatesSchema,
  type DabusJobRunDto,
  type EntityCounts,
  type EntityRowDtoMap,
  type EntityType,
  type JobRunStatus,
} from '@dabus-simulator/shared';

export const isEntityType = (v: string): v is EntityType => (ENTITY_TYPES as readonly string[]).includes(v);

export function toJobRunDto(r: DabusJobRunRow): DabusJobRunDto {
  return {
    id: r.id,
    jobName: r.jobName,
    entityType: r.entityType,
    status: r.status as JobRunStatus,
    recordsProcessed: r.recordsProcessed,
    startedAt: r.startedAt.toISOString(),
    finishedAt: r.finishedAt ? r.finishedAt.toISOString() : null,
    errorMessage: r.errorMessage,
  };
}

export async function listJobRuns(limit: number): Promise<DabusJobRunDto[]> {
  const rows = await getDb().select().from(dabusJobRuns).orderBy(desc(dabusJobRuns.startedAt)).limit(limit);
  return rows.map(toJobRunDto);
}

export async function lastRunByJob(): Promise<Record<string, string | null>> {
  const rows = await getDb()
    .select({ jobName: dabusJobRuns.jobName, last: sql<Date | null>`max(${dabusJobRuns.startedAt})` })
    .from(dabusJobRuns)
    .groupBy(dabusJobRuns.jobName);
  return Object.fromEntries(rows.map((r) => [r.jobName, r.last ? new Date(r.last).toISOString() : null]));
}

const TABLES = {
  orders: dabusOrders,
  products: dabusProducts,
  inventory: dabusInventoryItems,
  attributes: dabusAttributes,
  'inventory-sources': dabusInventorySources,
  categories: dabusCategories,
  customers: dabusCustomers,
  companies: dabusCompanies,
  shipments: dabusShipments,
} as const;

const countOf = async (table: PgTable): Promise<number> => {
  const [row] = await getDb().select({ count: sql<number>`count(*)::int` }).from(table);
  return row?.count ?? 0;
};

export async function countCoreEntities(): Promise<Omit<EntityCounts, 'shipments'>> {
  const [orders, products, inventory, attributes, inventorySources, categories, customers, companies] =
    await Promise.all([
      countOf(dabusOrders),
      countOf(dabusProducts),
      countOf(dabusInventoryItems),
      countOf(dabusAttributes),
      countOf(dabusInventorySources),
      countOf(dabusCategories),
      countOf(dabusCustomers),
      countOf(dabusCompanies),
    ]);
  return {
    orders,
    products,
    inventory,
    attributes,
    inventorySources,
    categories,
    customers,
    companies,
  };
}

const ts = (d: Date) => d.toISOString();

export async function listEntities<T extends EntityType>(
  type: T,
  page: number,
  pageSize: number,
): Promise<{ items: EntityRowDtoMap[T][]; total: number }> {
  const db = getDb();
  const offset = (page - 1) * pageSize;
  const total = await countOf(TABLES[type]);

  // Each branch returns the camelCase row DTO defined in @dabus-simulator/shared.
  const items = await (async (): Promise<unknown[]> => {
    switch (type) {
      case 'orders':
        return (await db.select().from(dabusOrders).orderBy(desc(dabusOrders.updatedAt)).limit(pageSize).offset(offset)).map(
          (r) => ({
            id: r.id,
            orderNumber: r.orderNumber,
            orderOrigin: r.orderOrigin,
            status: r.status,
            currency: r.currency,
            total: r.total,
            contactEmail: r.contactEmail,
            customer: r.customerJson,
            items: r.itemsJson,
            createdAt: ts(r.createdAt),
            updatedAt: ts(r.updatedAt),
          }),
        );
      case 'products':
        return (await db.select().from(dabusProducts).orderBy(desc(dabusProducts.updatedAt)).limit(pageSize).offset(offset)).map(
          (r) => ({
            id: r.id,
            sku: r.sku,
            name: r.name,
            price: r.price,
            currency: r.currency,
            status: r.status,
            createdAt: ts(r.createdAt),
            updatedAt: ts(r.updatedAt),
          }),
        );
      case 'inventory':
        return (
          await db
            .select()
            .from(dabusInventoryItems)
            .orderBy(desc(dabusInventoryItems.updatedAt))
            .limit(pageSize)
            .offset(offset)
        ).map((r) => ({
          id: r.id,
          sku: r.sku,
          sourceCode: r.sourceCode,
          quantity: r.quantity,
          status: r.status,
          createdAt: ts(r.createdAt),
          updatedAt: ts(r.updatedAt),
        }));
      case 'attributes':
        return (
          await db
            .select()
            .from(dabusAttributes)
            .orderBy(desc(dabusAttributes.updatedAt))
            .limit(pageSize)
            .offset(offset)
        ).map((r) => ({
          id: r.id,
          code: r.code,
          label: r.label,
          type: r.type,
          options: r.optionsJson,
          createdAt: ts(r.createdAt),
          updatedAt: ts(r.updatedAt),
        }));
      case 'inventory-sources':
        return (
          await db
            .select()
            .from(dabusInventorySources)
            .orderBy(desc(dabusInventorySources.updatedAt))
            .limit(pageSize)
            .offset(offset)
        ).map((r) => ({
          id: r.id,
          code: r.code,
          name: r.name,
          description: r.description,
          email: r.email,
          contactName: r.contactName,
          countryId: r.countryId,
          regionCode: r.regionCode,
          city: r.city,
          street: r.street,
          postcode: r.postcode,
          phone: r.phone,
          createdAt: ts(r.createdAt),
          updatedAt: ts(r.updatedAt),
        }));
      case 'categories':
        return (
          await db.select().from(dabusCategories).orderBy(desc(dabusCategories.updatedAt)).limit(pageSize).offset(offset)
        ).map((r) => ({
          id: r.id,
          code: r.code,
          name: r.name,
          parentCode: r.parentCode,
          position: r.position,
          createdAt: ts(r.createdAt),
          updatedAt: ts(r.updatedAt),
        }));
      case 'customers':
        return (
          await db.select().from(dabusCustomers).orderBy(desc(dabusCustomers.updatedAt)).limit(pageSize).offset(offset)
        ).map((r) => ({
          id: r.id,
          identifier: r.identifier,
          email: r.email,
          firstName: r.firstName,
          lastName: r.lastName,
          createdAt: ts(r.createdAt),
          updatedAt: ts(r.updatedAt),
        }));
      case 'companies':
        return (
          await db.select().from(dabusCompanies).orderBy(desc(dabusCompanies.updatedAt)).limit(pageSize).offset(offset)
        ).map((r) => ({
          id: r.id,
          identifier: r.identifier,
          name: r.name,
          email: r.email,
          country: r.country,
          status: r.status,
          associates: companyAssociatesSchema.parse(JSON.parse(r.associatesJson)),
          createdAt: ts(r.createdAt),
          updatedAt: ts(r.updatedAt),
        }));
      case 'shipments':
        return (
          await db.select().from(dabusShipments).orderBy(desc(dabusShipments.updatedAt)).limit(pageSize).offset(offset)
        ).map((r) => ({
          id: r.id,
          orderNumber: r.orderNumber,
          trackingNumber: r.trackingNumber,
          carrier: r.carrier,
          status: r.status,
          createdAt: ts(r.createdAt),
          updatedAt: ts(r.updatedAt),
        }));
    }
  })();

  return { items: items as EntityRowDtoMap[T][], total };
}
