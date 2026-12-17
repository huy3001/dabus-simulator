import { existsSync } from 'node:fs';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { getDb } from './client';
import { dabusProducts, dabusJobRuns } from './schema';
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

/**
 * Creates the schema on first boot (skipped when `db:push` already created it),
 * then seeds starter data if the simulator database is empty.
 */
export async function bootstrapDatabase(): Promise<{ migrated: boolean; seeded: boolean }> {
  const db = getDb();

  const existing = await db.execute<{ present: string | null }>(
    sql`select to_regclass('public.dabus_orders') as present`,
  );
  let migrated = false;
  if (!existing.rows[0]?.present) {
    await migrate(db, { migrationsFolder: resolveMigrationsFolder() });
    migrated = true;
  }

  const [{ count: products } = { count: 0 }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(dabusProducts);
  const [{ count: runs } = { count: 0 }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(dabusJobRuns);

  let seeded = false;
  if (products === 0 && runs === 0) {
    await seedDatabase(db);
    seeded = true;
  }
  return { migrated, seeded };
}
