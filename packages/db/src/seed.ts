import { closeDb, getDb } from './client';
import { seedDatabase } from './seed-data';

async function main(): Promise<void> {
  await seedDatabase(getDb());
  console.log('[db:seed] starter data inserted (idempotent)');
}

main()
  .catch((err) => {
    console.error('[db:seed] failed', err);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
