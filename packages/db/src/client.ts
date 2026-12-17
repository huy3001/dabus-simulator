import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export const DEFAULT_DATABASE_URL = 'postgres://dabus:dabus@127.0.0.1:5440/dabus';

export type Database = NodePgDatabase<typeof schema>;

interface DbGlobals {
  __dabusPool?: Pool;
  __dabusDb?: Database;
}

const g = globalThis as typeof globalThis & DbGlobals;

export function getDatabaseUrl(): string {
  return process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL;
}

/** Lazily-created pool cached on `globalThis` so hot-reloads never leak connections. */
export function getPool(): Pool {
  if (!g.__dabusPool) {
    g.__dabusPool = new Pool({ connectionString: getDatabaseUrl(), max: 10 });
    g.__dabusPool.on('error', (err) => {
      console.error('[db] idle pool client error', err);
    });
  }
  return g.__dabusPool;
}

export function getDb(): Database {
  if (!g.__dabusDb) {
    g.__dabusDb = drizzle(getPool(), { schema });
  }
  return g.__dabusDb;
}

export async function closeDb(): Promise<void> {
  const pool = g.__dabusPool;
  g.__dabusPool = undefined;
  g.__dabusDb = undefined;
  if (pool) await pool.end();
}
