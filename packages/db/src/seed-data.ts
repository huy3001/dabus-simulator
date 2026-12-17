import type { Database } from './client';
import {
  dabusCategories,
  dabusCompanies,
  dabusCustomers,
  dabusInventoryItems,
  dabusJobRuns,
  dabusOrders,
  dabusProducts,
  dabusShipments,
} from './schema';

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

/** Idempotent: every insert is `ON CONFLICT DO NOTHING` (job runs are only added when none exist). */
export async function seedDatabase(db: Database): Promise<void> {
  await db
    .insert(dabusCategories)
    .values([
      { code: 'root', name: 'Root', parentCode: null, position: 0, payload: {} },
      { code: 'umbrellas', name: 'Umbrellas', parentCode: 'root', position: 1, payload: {} },
      { code: 'accessories', name: 'Accessories', parentCode: 'root', position: 2, payload: {} },
    ])
    .onConflictDoNothing();

  await db
    .insert(dabusProducts)
    .values([
      {
        sku: 'j234-wx-2015',
        name: 'Yellow Umbrella',
        price: 49.95,
        currency: 'EUR',
        status: 'enabled',
        payload: { special_price: 39.95, qty: 20, values: { brand: 'Sunny' } },
      },
      {
        sku: 'abcd-123',
        name: 'Black Travel Umbrella',
        price: 24.5,
        currency: 'EUR',
        status: 'enabled',
        payload: { qty: 150 },
      },
      {
        sku: 'rain-cape-01',
        name: 'Rain Cape',
        price: 18,
        currency: 'EUR',
        status: 'enabled',
        payload: { qty: 75 },
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(dabusInventoryItems)
    .values([
      { sku: 'j234-wx-2015', sourceCode: 'default-warehouse', quantity: 20, status: 1 },
      { sku: 'abcd-123', sourceCode: 'default-warehouse', quantity: 150, status: 1 },
      { sku: 'rain-cape-01', sourceCode: 'default-warehouse', quantity: 75, status: 1 },
    ])
    .onConflictDoNothing();

  await db
    .insert(dabusCompanies)
    .values({
      identifier: 'company-acme',
      name: 'Acme Corp',
      email: 'info@acme.example',
      country: 'NL',
      payload: {
        admin_user_email: 'jane.doe@acme.example',
        user_emails: ['jane.doe@acme.example'],
        city: 'Amsterdam',
        postcode: '1011AB',
        telephone: '+31201234567',
      },
    })
    .onConflictDoNothing();

  await db
    .insert(dabusCustomers)
    .values({
      identifier: 'cust-1001',
      email: 'jane.doe@acme.example',
      firstName: 'Jane',
      lastName: 'Doe',
      payload: { title: 'Ms', gender: 2 },
    })
    .onConflictDoNothing();

  await db
    .insert(dabusOrders)
    .values({
      orderNumber: 'ORDER-1001',
      orderOrigin: 'commercetools',
      status: 'processing',
      currency: 'EUR',
      total: 49.95,
      contactEmail: 'jane.doe@acme.example',
      customerJson: {
        identifier: 'cust-1001',
        email: 'jane.doe@acme.example',
        first_name: 'Jane',
        last_name: 'Doe',
      },
      itemsJson: [{ sku: 'j234-wx-2015', name: 'Yellow Umbrella', qty: 1, price: 49.95 }],
      payload: { is_guest: false },
    })
    .onConflictDoNothing();

  await db
    .insert(dabusShipments)
    .values({
      orderNumber: 'ORDER-1001',
      trackingNumber: 'TRK-98765',
      carrier: 'dhl',
      status: 'shipped',
      payload: {
        carrier_code: 'dhl',
        carrier_url: 'https://www.dhl.com/track?id=TRK-98765',
        despatch_date: new Date().toISOString().slice(0, 10),
        items: [{ sku: 'j234-wx-2015', qty: 1 }],
      },
    })
    .onConflictDoNothing();

  const existingRuns = await db.select({ id: dabusJobRuns.id }).from(dabusJobRuns).limit(1);
  if (existingRuns.length === 0) {
    const run = (
      jobName: string,
      entityType: string,
      recordsProcessed: number,
      startedMinutesAgo: number,
    ) => ({
      jobName,
      entityType,
      status: 'SUCCESS',
      recordsProcessed,
      startedAt: minutesAgo(startedMinutesAgo),
      finishedAt: new Date(minutesAgo(startedMinutesAgo).getTime() + 1_500),
    });
    await db.insert(dabusJobRuns).values([
      run('inventory-stock-sync', 'inventory', 3, 5),
      run('product-master-sync', 'products', 3, 10),
      run('order-sync', 'orders', 1, 15),
      run('shipment-sync', 'shipments', 1, 20),
    ]);
  }
}
