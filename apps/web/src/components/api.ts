import type { ApiErrorResponse } from '@dabus-simulator/shared/types';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { cache: 'no-store', ...init });
  } catch (err) {
    throw new ApiError(err instanceof Error ? err.message : 'Network error', 0);
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const e = body as ApiErrorResponse | null;
    throw new ApiError(e?.message ?? e?.error ?? `Request failed (${res.status})`, res.status);
  }
  return body as T;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' });
}

export function formatDuration(startedAt: string, finishedAt: string | null): string {
  if (!finishedAt) return '—';
  const ms = new Date(finishedAt).getTime() - new Date(startedAt).getTime();
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

export function formatRelative(iso: string | null | undefined): string {
  if (!iso) return '—';
  const diff = new Date(iso).getTime() - Date.now();
  const abs = Math.abs(diff);
  const mins = Math.round(abs / 60_000);
  const text = mins < 1 ? 'less than a minute' : mins < 60 ? `${mins} min` : `${Math.round(mins / 60)} h`;
  return diff >= 0 ? `in ${text}` : `${text} ago`;
}
