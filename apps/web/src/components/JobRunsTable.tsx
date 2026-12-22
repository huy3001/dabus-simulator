'use client';

import { useEffect, useState } from 'react';
import type { DabusJobRunDto } from '@dabus-simulator/shared/types';
import { formatDateTime, formatDuration } from './api';
import { EmptyState, StatusBadge } from './ui';

const PAGE_SIZE = 8;

export function JobRunsTable({ runs }: { runs: DabusJobRunDto[] }) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(runs.length / PAGE_SIZE));
  const pageStart = (page - 1) * PAGE_SIZE;
  const visibleRuns = runs.slice(pageStart, pageStart + PAGE_SIZE);

  useEffect(() => {
    setPage((currentPage) => Math.min(currentPage, Math.max(1, Math.ceil(runs.length / PAGE_SIZE))));
  }, [runs]);

  if (runs.length === 0) return <EmptyState>No job runs recorded yet.</EmptyState>;

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-slate-500">
            <tr>
              <th className="py-2 pr-4">Job</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 pr-4 text-right">Records</th>
              <th className="py-2 pr-4">Started</th>
              <th className="py-2">Duration</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleRuns.map((r) => (
              <tr key={r.id}>
                <td className="py-2 pr-4">
                  <div className="font-medium">{r.jobName}</div>
                  <div className="text-xs text-slate-500">{r.entityType}</div>
                </td>
                <td className="py-2 pr-4">
                  <StatusBadge status={r.status} />
                  {r.errorMessage && <div className="mt-1 max-w-xs truncate text-xs text-red-700" title={r.errorMessage}>{r.errorMessage}</div>}
                </td>
                <td className="py-2 pr-4 text-right tabular-nums">{r.recordsProcessed}</td>
                <td className="py-2 pr-4">{formatDateTime(r.startedAt)}</td>
                <td className="py-2">{formatDuration(r.startedAt, r.finishedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {runs.length > PAGE_SIZE && (
        <div className="mt-3 flex items-center justify-between text-sm text-slate-600">
          <span>Page {page} of {totalPages}</span>
          <span className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((currentPage) => currentPage - 1)}
              className="rounded-md border border-slate-300 px-3 py-1 hover:bg-slate-50 disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((currentPage) => currentPage + 1)}
              className="rounded-md border border-slate-300 px-3 py-1 hover:bg-slate-50 disabled:opacity-50"
            >
              Next
            </button>
          </span>
        </div>
      )}
    </>
  );
}
