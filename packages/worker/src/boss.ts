import { PgBoss } from 'pg-boss';
import {
  JOB_DEFINITIONS,
  JOB_NAMES,
  type JobName,
  type ScheduledCronJobDto,
} from '@dabus-simulator/shared';
import { getDatabaseUrl } from '@dabus-simulator/db';
import { runSyncJob, type JobPayload } from './jobs';

declare global {
  // eslint-disable-next-line no-var
  var __pgBoss: PgBoss | undefined;
  // eslint-disable-next-line no-var
  var __pgBossStarting: Promise<PgBoss> | undefined;
}

/** Returns the running singleton, or undefined if `startBoss()` has not completed yet. */
export function getBoss(): PgBoss | undefined {
  return globalThis.__pgBoss;
}

async function boot(): Promise<PgBoss> {
  const boss = new PgBoss({ connectionString: getDatabaseUrl(), max: 5 });
  boss.on('error', (err) => console.error('[pg-boss] error', err));
  await boss.start();

  for (const { jobName, cron } of JOB_DEFINITIONS) {
    await boss.createQueue(jobName);
    await boss.schedule(jobName, cron, { triggeredBy: 'cron' } satisfies JobPayload);
    await boss.work<JobPayload>(jobName, async (jobs) => {
      for (const job of jobs) {
        await runSyncJob(jobName, job.data ?? {});
      }
    });
  }

  console.log(`[pg-boss] started; schedules: ${JOB_NAMES.join(', ')}`);
  return boss;
}

/**
 * Idempotent singleton start. Both the instrumentation hook and API routes may call this; the
 * instance and the in-flight promise live on `globalThis` so hot-reloads never register a second
 * set of workers/cron listeners.
 */
export function startBoss(): Promise<PgBoss> {
  if (globalThis.__pgBoss) return Promise.resolve(globalThis.__pgBoss);
  if (!globalThis.__pgBossStarting) {
    globalThis.__pgBossStarting = boot()
      .then((boss) => {
        globalThis.__pgBoss = boss;
        return boss;
      })
      .finally(() => {
        globalThis.__pgBossStarting = undefined;
      });
  }
  return globalThis.__pgBossStarting;
}

export async function stopBoss(): Promise<void> {
  const boss = globalThis.__pgBoss;
  globalThis.__pgBoss = undefined;
  if (boss) await boss.stop({ graceful: true, timeout: 10_000 });
}

export function isJobName(value: string): value is JobName {
  return (JOB_NAMES as readonly string[]).includes(value);
}

/** Enqueues an immediate run (used by `POST /api/admin/jobs/[jobName]/run`). */
export async function enqueueJob(jobName: JobName): Promise<string | null> {
  const boss = await startBoss();
  return boss.send(jobName, { triggeredBy: 'manual-ui' } satisfies JobPayload);
}

/** Schedules currently registered in `pgboss.schedule`, joined with static job metadata. */
export async function listSchedules(
  lastRunByJob: Record<string, string | null> = {},
): Promise<ScheduledCronJobDto[]> {
  const boss = getBoss();
  const registered = boss ? await boss.getSchedules() : [];
  return JOB_DEFINITIONS.map((def) => {
    const row = registered.find((s) => s.name === def.jobName);
    const cron = row?.cron ?? def.cron;
    const timezone = row?.timezone ?? 'UTC';
    let nextRunAt: string | null = null;
    if (boss) {
      const [next] = boss.previewSchedule(cron, { tz: timezone, count: 1 });
      nextRunAt = next ? next.toISOString() : null;
    }
    return {
      jobName: def.jobName,
      entityType: def.entityType,
      cron,
      description: def.description,
      timezone,
      nextRunAt,
      lastRunAt: lastRunByJob[def.jobName] ?? null,
      registered: Boolean(row),
    };
  });
}
