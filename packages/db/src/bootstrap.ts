import { existsSync } from 'node:fs';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { getDb } from './client';
import { dabusAttributes, dabusInventorySources, dabusProducts, dabusJobRuns } from './schema';
import { seedDatabase } from './seed-data';

function resolveMigrationsFolder(): string {
  const candidates = [
    process.env.DRIZZLE_MIGRATIONS_DIR,
    path.resolve(process.cwd(), 'packages/db/drizzle'),
    path.resolve(process.cwd(), '../../packages/db/drizzle'),
    path.resolve(process.cwd(), 'drizzle'),
  ].filter((p): p is string => Boolean(p));
  const found = candidates.find((p) => existsSync(path.join(p, 'meta', '_journal.json')));
  if (!found) {
    throw new Error(`Drizzle migrations folder not found. Tried: ${candidates.join(', ')}`);
  }
  return found;
}

async function createPushManagedTables(db: ReturnType<typeof getDb>): Promise<void> {
  await db.execute(sql`
    create table if not exists dabus_attributes (
      id integer primary key generated always as identity,
      code text not null unique,
      label text not null,
      type text not null,
      options_json jsonb default '[]'::jsonb not null,
      created_at timestamp with time zone default now() not null,
      updated_at timestamp with time zone default now() not null
    )
  `);
  await db.execute(sql`
    create index if not exists dabus_attributes_updated_at_idx
    on dabus_attributes (updated_at)
  `);
  await db.execute(sql`
    create table if not exists dabus_inventory_sources (
      id integer primary key generated always as identity,
      code text not null unique,
      name text,
      description text,
      email text,
      contact_name text,
      country_id text,
      region_code text,
      city text,
      street text,
      postcode text,
      phone text,
      created_at timestamp with time zone default now() not null,
      updated_at timestamp with time zone default now() not null
    )
  `);
  await db.execute(sql`
    create index if not exists dabus_inventory_sources_updated_at_idx
    on dabus_inventory_sources (updated_at)
  `);
  const [shipmentItemsColumn] = (
    await db.execute<{ present: string | null }>(
      sql`
        select to_regclass('public.dabus_shipments')::text
          || '.items_json' as present
        where exists (
          select 1
          from information_schema.columns
          where table_schema = 'public'
            and table_name = 'dabus_shipments'
            and column_name = 'items_json'
        )
      `,
    )
  ).rows;
  if (!shipmentItemsColumn?.present) {
    await db.execute(sql`
      alter table dabus_shipments
      add column items_json jsonb default '[]'::jsonb not null
    `);
    await db.execute(sql`
      update dabus_shipments
      set items_json = payload -> 'items'
      where jsonb_typeof(payload -> 'items') = 'array'
    `);
  }

  const companyColumns = await db.execute<{ column_name: string }>(sql`
    select column_name
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'dabus_companies'
      and column_name in ('status', 'associates_json')
  `);
  const existingCompanyColumns = new Set(companyColumns.rows.map((row) => row.column_name));
  if (!existingCompanyColumns.has('status')) {
    await db.execute(sql`
      alter table dabus_companies
      add column status text default 'Active' not null
    `);
    await db.execute(sql`
      update dabus_companies
      set status = coalesce(nullif(payload ->> 'status', ''), 'Active')
    `);
  }
  if (!existingCompanyColumns.has('associates_json')) {
    await db.execute(sql`
      alter table dabus_companies
      add column associates_json text default '[]' not null
    `);
    await db.execute(sql`
      update dabus_companies
      set associates_json = case
        when jsonb_typeof(payload -> 'associates') = 'array'
          then (payload -> 'associates')::text
        else '[]'
      end
    `);
  }
}

/**
 * Creates the schema on first boot, upgrades migration- and push-managed databases,
 * then idempotently adds starter data.
 */
export async function bootstrapDatabase(): Promise<{ migrated: boolean; seeded: boolean }> {
  const db = getDb();

  const existing = await db.execute<{ present: string | null }>(
    sql`select to_regclass('public.dabus_orders') as present`,
  );
  const migrationState = await db.execute<{ present: string | null }>(
    sql`select to_regclass('drizzle.__drizzle_migrations') as present`,
  );
  const freshDatabase = !existing.rows[0]?.present;
  const usesMigrations = Boolean(migrationState.rows[0]?.present);
  let migrated = freshDatabase;
  if (freshDatabase || usesMigrations) {
    await migrate(db, { migrationsFolder: resolveMigrationsFolder() });
  } else {
    const [attributeTable] = (
      await db.execute<{ present: string | null }>(
        sql`select to_regclass('public.dabus_attributes') as present`,
      )
    ).rows;
    migrated = !attributeTable?.present;
  }
  await createPushManagedTables(db);

  const [{ count: products } = { count: 0 }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(dabusProducts);
  const [{ count: runs } = { count: 0 }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(dabusJobRuns);
  const [{ count: attributes } = { count: 0 }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(dabusAttributes);
  const [{ count: inventorySources } = { count: 0 }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(dabusInventorySources);

  const seeded = (products === 0 && runs === 0) || attributes === 0 || inventorySources === 0;
  await seedDatabase(db);
  return { migrated, seeded };
}
