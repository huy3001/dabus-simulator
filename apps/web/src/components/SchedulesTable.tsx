'use client';

import type { ScheduledCronJobDto } from '@dabus-simulator/shared/types';
import { formatDateTime, formatRelative } from './api';
import { EmptyState } from './ui';

export function SchedulesTable({
  schedules,
  runningJob,
  onRun,
}: {
  schedules: ScheduledCronJobDto[];
  runningJob: string | null;
  onRun: (jobName: ScheduledCronJobDto['jobName']) => void;
}) {
  if (schedules.length === 0) return <EmptyState>No schedules registered.</EmptyState>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-xs uppercase text-slate-500">
          <tr>
            <th className="py-2 pr-4">Job</th>
            <th className="py-2 pr-4">Cron</th>
            <th className="py-2 pr-4">Next run</th>
            <th className="py-2 pr-4">Last run</th>
            <th className="py-2 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {schedules.map((s) => (
            <tr key={s.jobName}>
              <td className="py-2 pr-4">
                <div className="font-medium">{s.jobName}</div>
                <div className="text-xs text-slate-500">{s.description}</div>
                {!s.registered && <div className="text-xs text-amber-700">Not registered in pg-boss</div>}
              </td>
              <td className="py-2 pr-4 font-mono text-xs">{s.cron}</td>
              <td className="py-2 pr-4" title={formatDateTime(s.nextRunAt)}>
                {formatRelative(s.nextRunAt)}
              </td>
              <td className="py-2 pr-4" title={formatDateTime(s.lastRunAt)}>
                {formatRelative(s.lastRunAt)}
              </td>
              <td className="py-2 text-right">
                <button
                  type="button"
                  onClick={() => onRun(s.jobName)}
                  disabled={runningJob !== null}
                  className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
                >
                  {runningJob === s.jobName ? 'Queuing…' : 'Run Now'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
