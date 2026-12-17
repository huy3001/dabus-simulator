export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  const [{ bootstrapDatabase }, { startBoss }] = await Promise.all([
    import('@dabus-simulator/db'),
    import('@dabus-simulator/worker'),
  ]);

  try {
    const { migrated, seeded } = await bootstrapDatabase();
    console.log(`[bootstrap] database ready (migrated=${migrated}, seeded=${seeded})`);
    // startBoss() keeps the instance on globalThis.__pgBoss, so hot-reloads are no-ops.
    await startBoss();
  } catch (err) {
    // Keep the server up so the dashboard can surface the unhealthy state.
    console.error('[bootstrap] failed to initialise database / pg-boss', err);
  }
}
