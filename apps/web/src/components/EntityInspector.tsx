'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { EntityListResponse, EntityType } from '@dabus-simulator/shared/types';
import { ENTITY_TYPES } from '@dabus-simulator/shared/types';
import { ApiError, apiFetch, formatDateTime } from './api';
import { EmptyState, ErrorState, Panel } from './ui';

const PAGE_SIZE = 10;
const VISIBLE_ENTITY_TYPES = ENTITY_TYPES;

const TAB_LABELS: Record<EntityType, string> = {
  orders: 'Orders',
  products: 'Products',
  inventory: 'Inventory',
  attributes: 'Attributes',
  'inventory-sources': 'Inventory Sources',
  categories: 'Categories',
  customers: 'Customers',
  companies: 'Companies',
  shipments: 'Shipments',
};

/** Columns shown per entity (keys of the row DTOs in @dabus-simulator/shared). */
const COLUMNS: Record<EntityType, string[]> = {
  orders: ['orderNumber', 'orderOrigin', 'status', 'total', 'currency', 'contactEmail', 'updatedAt'],
  products: ['sku', 'name', 'price', 'currency', 'status', 'updatedAt'],
  inventory: ['sku', 'sourceCode', 'quantity', 'status', 'updatedAt'],
  attributes: ['code', 'label', 'type', 'options', 'updatedAt'],
  'inventory-sources': ['code', 'name', 'email', 'contactName', 'countryId', 'city', 'updatedAt'],
  categories: ['code', 'name', 'parentCode', 'position', 'updatedAt'],
  customers: ['email', 'firstName', 'lastName', 'identifier', 'updatedAt'],
  companies: ['name', 'identifier', 'email', 'country', 'status', 'associates', 'updatedAt'],
  shipments: ['orderNumber', 'trackingNumber', 'carrier', 'status', 'updatedAt'],
};

const headerOf = (key: string) => key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());

function associatesCell(value: unknown): ReactNode {
  const associates = Array.isArray(value)
    ? value.filter(
        (associate): associate is { email: string; roles: string[] } =>
          typeof associate === 'object' &&
          associate !== null &&
          typeof (associate as { email?: unknown }).email === 'string' &&
          Array.isArray((associate as { roles?: unknown }).roles) &&
          (associate as { roles: unknown[] }).roles.every((role) => typeof role === 'string'),
      )
    : [];

  return (
    <div className="flex min-w-56 flex-wrap items-center gap-1.5">
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
        {associates.length}
      </span>
      {associates.map((associate, index) => (
        <span
          key={`${associate.email}-${index}`}
          className="rounded-full bg-sky-50 px-2 py-0.5 text-xs text-sky-800"
        >
          {associate.email}
          {associate.roles.length > 0 ? ` (${associate.roles.join(', ')})` : ''}
        </span>
      ))}
    </div>
  );
}

function cell(key: string, value: unknown): ReactNode {
  if (key === 'associates') return associatesCell(value);
  if (value === null || value === undefined || value === '') return '—';
  if (key.endsWith('At') && typeof value === 'string') return formatDateTime(value);
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function EntityInspector({ refreshKey }: { refreshKey: number }) {
  const [tab, setTab] = useState<EntityType>('orders');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<EntityListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await apiFetch<EntityListResponse>(`/api/admin/entities/${tab}?page=${page}&pageSize=${PAGE_SIZE}`));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load entities');
    } finally {
      setLoading(false);
    }
  }, [tab, page]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const columns = COLUMNS[tab];

  return (
    <Panel title="Persisted Entity Inspector">
      <div role="tablist" className="mb-4 flex flex-wrap gap-1">
        {VISIBLE_ENTITY_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={t === tab}
            onClick={() => {
              setTab(t);
              setPage(1);
              setData(null);
            }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${t === tab ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : loading && !data ? (
        <EmptyState>Loading…</EmptyState>
      ) : !data || data.items.length === 0 ? (
        <EmptyState>No {TAB_LABELS[tab].toLowerCase()} stored yet.</EmptyState>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-500">
                <tr>
                  {columns.map((c) => (
                    <th key={c} className="py-2 pr-4">
                      {headerOf(c)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((row, i) => (
                  <tr key={String(row.id ?? i)}>
                    {columns.map((c) => (
                      <td key={c} className="whitespace-nowrap py-2 pr-4">
                        {cell(c, row[c])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center justify-between text-sm text-slate-600">
            <span>
              {data.total} total · page {page} of {totalPages}
            </span>
            <span className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-md border border-slate-300 px-3 py-1 hover:bg-slate-50 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-md border border-slate-300 px-3 py-1 hover:bg-slate-50 disabled:opacity-50"
              >
                Next
              </button>
            </span>
          </div>
        </>
      )}
    </Panel>
  );
}
