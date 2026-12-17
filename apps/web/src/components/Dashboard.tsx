'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AdminOverviewResponse, JobName, RunJobResponse } from '@dabus-simulator/shared/types';
import { ApiError, apiFetch } from './api';
import { EntityInspector } from './EntityInspector';
import { JobRunsTable } from './JobRunsTable';
import { KpiCards } from './KpiCards';
import { SchedulesTable } from './SchedulesTable';
import { StatusHeader } from './StatusHeader';
import { EmptyState, ErrorState, Panel } from './ui';

interface Toast {
  kind: 'success' | 'error';
  text: string;
}

export function Dashboard() {
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [runningJob, setRunningJob] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((t: Toast) => {
    setToast(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setOverview(await apiFetch<AdminOverviewResponse>('/api/admin/overview'));
      setError(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load overview');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [refresh]);

  const runJob = useCallback(
    async (jobName: JobName) => {
      setRunningJob(jobName);
      try {
        const res = await apiFetch<RunJobResponse>(`/api/admin/jobs/${jobName}/run`, { method: 'POST' });
        if (!res.queued) throw new ApiError('Job was not queued (a throttled duplicate may exist)', 409);
        showToast({ kind: 'success', text: `${jobName} queued (job ${res.jobId})` });
        // The worker picks the job up within a few seconds; refresh to show the new run row.
        setTimeout(() => void refresh(), 3000);
      } catch (err) {
        showToast({ kind: 'error', text: err instanceof ApiError ? err.message : `Failed to run ${jobName}` });
      } finally {
        setRunningJob(null);
      }
    },
    [refresh, showToast],
  );

  return (
    <div className="min-h-screen">
      <StatusHeader overview={overview} loading={loading} onRefresh={() => void refresh()} />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
        {error && <ErrorState message={error} onRetry={() => void refresh()} />}

        <KpiCards counts={overview?.counts ?? null} />

        <div className="grid gap-6 xl:grid-cols-2">
          <Panel title="Scheduled Cron Jobs (pg-boss)">
            {overview ? (
              <SchedulesTable schedules={overview.schedules} runningJob={runningJob} onRun={(j) => void runJob(j)} />
            ) : (
              <EmptyState>{loading ? 'Loading…' : 'No data.'}</EmptyState>
            )}
          </Panel>
          <Panel title="Recent Job Executions">
            {overview ? (
              <JobRunsTable runs={overview.recentJobRuns} />
            ) : (
              <EmptyState>{loading ? 'Loading…' : 'No data.'}</EmptyState>
            )}
          </Panel>
        </div>

        <EntityInspector refreshKey={refreshKey} />
      </main>

      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 max-w-sm rounded-lg px-4 py-3 text-sm text-white shadow-lg ${toast.kind === 'success' ? 'bg-emerald-600' : 'bg-red-600'}`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
