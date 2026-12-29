import type { EntityCounts } from '@dabus-simulator/shared/types';

const CARDS: Array<{ type: keyof EntityCounts; label: string }> = [
  { type: 'orders', label: 'Orders' },
  { type: 'products', label: 'Products' },
  { type: 'inventory', label: 'Inventory Items' },
  { type: 'attributes', label: 'Attributes' },
  { type: 'inventorySources', label: 'Inventory Sources' },
  { type: 'categories', label: 'Categories' },
  { type: 'customers', label: 'Customers' },
  { type: 'companies', label: 'Companies' },
  { type: 'shipments', label: 'Shipments' },
];

export function KpiCards({ counts }: { counts: EntityCounts | null }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-9">
      {CARDS.map(({ type, label }) => (
        <div key={type} className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{counts ? counts[type] : '—'}</p>
        </div>
      ))}
    </div>
  );
}
