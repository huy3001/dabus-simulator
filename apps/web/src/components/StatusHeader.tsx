'use client';

import type { AdminOverviewResponse } from '@dabus-simulator/shared/types';
import { HealthDot } from './ui';

export function StatusHeader({
  overview,
  loading,
  onRefresh,
}: {
  overview: AdminOverviewResponse | null;
  loading: boolean;
  onRefresh: () => void;
}) {
  const health = overview?.health;
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold">Dabus Local Simulator</h1>
          <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700">
            {overview?.baseUrl ?? 'http://127.0.0.1:4000'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <HealthDot label="PostgreSQL" up={health ? health.database === 'up' : null} />
          <HealthDot label="pg-boss" up={health ? health.pgBoss === 'up' : null} />
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>
    </header>
  );
}
