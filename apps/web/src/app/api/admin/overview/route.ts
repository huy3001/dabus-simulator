import { NextResponse } from 'next/server';
import { count, sql } from 'drizzle-orm';
import { dabusShipments, getDb } from '@dabus-simulator/db';
import { getBoss, listSchedules } from '@dabus-simulator/worker';
import type { AdminOverviewResponse, HealthStatusDto } from '@dabus-simulator/shared';
import { countCoreEntities, lastRunByJob, listJobRuns } from '@/lib/admin';

export const dynamic = 'force-dynamic';

async function checkHealth(): Promise<HealthStatusDto> {
  let database: HealthStatusDto['database'] = 'up';
  let message: string | undefined;
  try {
    await getDb().execute(sql`select 1`);
  } catch (err) {
    database = 'down';
    message = err instanceof Error ? err.message : String(err);
  }
  return { database, pgBoss: getBoss() ? 'up' : 'down', ...(message ? { message } : {}) };
}

export async function GET(): Promise<NextResponse> {
  const health = await checkHealth();
  if (health.database === 'down') {
    return NextResponse.json({ error: 'Database unavailable', message: health.message }, { status: 503 });
  }
  const [counts, shipmentCount, recentJobRuns, lastRuns] = await Promise.all([
    countCoreEntities(),
    getDb().select({ count: count() }).from(dabusShipments),
    listJobRuns(100),
    lastRunByJob(),
  ]);
  const body: AdminOverviewResponse = {
    baseUrl: 'http://127.0.0.1:4000',
    generatedAt: new Date().toISOString(),
    health,
    counts: {
      ...counts,
      shipments: shipmentCount[0]?.count ?? 0,
    },
    schedules: await listSchedules(lastRuns),
    recentJobRuns,
  };
  return NextResponse.json(body);
}
