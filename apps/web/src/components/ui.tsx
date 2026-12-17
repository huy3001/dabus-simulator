import type { JobRunStatus } from '@dabus-simulator/shared/types';

const STYLES: Record<JobRunStatus, string> = {
  SUCCESS: 'bg-emerald-100 text-emerald-800 ring-emerald-600/20',
  FAILED: 'bg-red-100 text-red-800 ring-red-600/20',
  RUNNING: 'bg-amber-100 text-amber-800 ring-amber-600/20',
};

export function StatusBadge({ status }: { status: JobRunStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLES[status] ?? 'bg-slate-100 text-slate-700 ring-slate-500/20'}`}
    >
      {status}
    </span>
  );
}

export function HealthDot({ label, up }: { label: string; up: boolean | null }) {
  const color = up === null ? 'bg-slate-400' : up ? 'bg-emerald-500' : 'bg-red-500';
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-slate-600">
      <span className={`h-2.5 w-2.5 rounded-full ${color}`} aria-hidden />
      {label}
    </span>
  );
}

export function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-sm text-slate-500">{children}</p>;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
      <p>{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-2 font-medium underline">
          Retry
        </button>
      )}
    </div>
  );
}
