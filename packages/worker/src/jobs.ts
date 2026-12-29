import { eq, sql } from 'drizzle-orm';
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
} from '@dabus-simulator/db';
import { JOB_DEFINITIONS, type JobName } from '@dabus-simulator/shared';

export interface JobPayload {
  triggeredBy?: 'cron' | 'manual-ui' | string;
}

type Touch = () => Promise<number>;

function touchers(): Record<JobName, Touch> {
  const db = getDb();
  return {
    'inventory-stock-sync': async () =>
      (
        await db
          .update(dabusInventoryItems)
          .set({ updatedAt: sql`now()` })
          .returning({ id: dabusInventoryItems.id })
      ).length,
    'product-master-sync': async () =>
      (
        await db
          .update(dabusProducts)
          .set({ updatedAt: sql`now()` })
          .returning({ id: dabusProducts.id })
      ).length,
    'order-sync': async () =>
      (
        await db
          .update(dabusOrders)
          .set({ updatedAt: sql`now()` })
          .returning({ id: dabusOrders.id })
      ).length,
    'category-sync': async () =>
      (
        await db
          .update(dabusCategories)
          .set({ updatedAt: sql`now()` })
          .returning({ id: dabusCategories.id })
      ).length,
    'company-sync': async () =>
      (await db.update(dabusCompanies).set({ updatedAt: sql`now()` }).returning({ id: dabusCompanies.id }))
        .length,
    'customer-sync': async () =>
      (await db.update(dabusCustomers).set({ updatedAt: sql`now()` }).returning({ id: dabusCustomers.id }))
        .length,
    'attribute-sync': async () =>
      (await db.update(dabusAttributes).set({ updatedAt: sql`now()` }).returning({ id: dabusAttributes.id }))
        .length,
    'inventory-source-sync': async () =>
      (
        await db
          .update(dabusInventorySources)
          .set({ updatedAt: sql`now()` })
          .returning({ id: dabusInventorySources.id })
      ).length,
    'shipment-sync': async () =>
      (
        await db
          .update(dabusShipments)
          .set({ updatedAt: sql`now()` })
          .returning({ id: dabusShipments.id })
      ).length,
  };
}

/**
 * Simulated sync: bumps `updated_at` on the job's entity table (so `delta[updatedFrom]` polling by
 * the Connect apps sees fresh data) and records the execution in `dabus_job_runs`.
 */
export async function runSyncJob(jobName: JobName, payload: JobPayload = {}): Promise<number> {
  const definition = JOB_DEFINITIONS.find((j) => j.jobName === jobName);
  if (!definition) throw new Error(`Unknown job: ${jobName}`);

  const db = getDb();
  const [run] = await db
    .insert(dabusJobRuns)
    .values({ jobName, entityType: definition.entityType, status: 'RUNNING' })
    .returning({ id: dabusJobRuns.id });
  if (!run) throw new Error('Failed to create job run record');

  try {
    const processed = await touchers()[jobName]();
    await db
      .update(dabusJobRuns)
      .set({ status: 'SUCCESS', recordsProcessed: processed, finishedAt: sql`now()` })
      .where(eq(dabusJobRuns.id, run.id));
    console.log(`[worker] ${jobName} SUCCESS (${processed} records, ${payload.triggeredBy ?? 'cron'})`);
    return processed;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await db
      .update(dabusJobRuns)
      .set({ status: 'FAILED', errorMessage: message, finishedAt: sql`now()` })
      .where(eq(dabusJobRuns.id, run.id));
    console.error(`[worker] ${jobName} FAILED: ${message}`);
    throw err;
  }
}
