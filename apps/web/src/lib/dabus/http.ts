import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export const notFound = (what: string) => new HttpError(404, `Unable to find ${what}.`);

export function json(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status });
}

export function errorResponse(err: unknown): NextResponse {
  if (err instanceof HttpError) {
    return json({ error: err.status === 404 ? 'Not Found' : 'Bad Request', message: err.message }, err.status);
  }
  if (err instanceof ZodError) {
    const message = err.issues.map((i) => `${i.path.join('.') || '(body)'}: ${i.message}`).join('; ');
    return json({ error: 'Bad Request', message }, 400);
  }
  console.error('[api] unhandled error', err);
  return json(
    { error: 'Internal Server Error', message: err instanceof Error ? err.message : String(err) },
    500,
  );
}

const toCamel = (key: string) => key.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

/** Adds camelCase twins of top-level snake_case keys so both client styles parse the same payload. */
export function withCamelAliases<T extends Record<string, unknown>>(obj: T): T & Record<string, unknown> {
  const out: Record<string, unknown> = { ...obj };
  for (const [key, value] of Object.entries(obj)) {
    if (key.includes('_')) out[toCamel(key)] = value;
  }
  return out as T & Record<string, unknown>;
}

export async function readJsonBody(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON.');
  }
}

export interface Delta {
  updatedFrom?: Date;
  updatedTo?: Date;
  page: number;
  pageSize: number;
}

const DEFAULT_PAGE_SIZE = 100;

function parseDate(raw: string | null, name: string): Date | undefined {
  if (!raw) return undefined;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, `Invalid ${name}: expected RFC 3339 date-time.`);
  return d;
}

function parsePositiveInt(raw: string | null, name: string, max?: number): number | undefined {
  if (!raw) return undefined;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || (max !== undefined && n > max)) {
    throw new HttpError(400, `Invalid ${name}.`);
  }
  return n;
}

/** Supports `delta[updatedFrom]=...` (OpenAPI deepObject) as well as flat `updatedFrom=...`. */
export function parseDelta(params: URLSearchParams): Delta {
  const read = (key: string) => params.get(`delta[${key}]`) ?? params.get(key);
  return {
    updatedFrom: parseDate(read('updatedFrom'), 'updatedFrom'),
    updatedTo: parseDate(read('updatedTo'), 'updatedTo'),
    page: parsePositiveInt(read('pageNumber'), 'pageNumber') ?? 1,
    pageSize: parsePositiveInt(read('pageSize'), 'pageSize', 100) ?? DEFAULT_PAGE_SIZE,
  };
}

export function compact<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== null && v !== undefined));
}
