import { NextResponse, type NextRequest } from 'next/server';
import type { ApiErrorResponse, EntityListResponse } from '@dabus-simulator/shared';
import { isEntityType, listEntities } from '@/lib/admin';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ entityType: string }> };

function intParam(raw: string | null, fallback: number, max: number): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 ? Math.min(n, max) : fallback;
}

export async function GET(
  req: NextRequest,
  ctx: Ctx,
): Promise<NextResponse<EntityListResponse | ApiErrorResponse>> {
  const { entityType } = await ctx.params;
  if (!isEntityType(entityType)) {
    return NextResponse.json({ error: 'Not Found', message: `Unknown entity type: ${entityType}` }, { status: 404 });
  }
  const page = intParam(req.nextUrl.searchParams.get('page'), 1, 100_000);
  const pageSize = intParam(req.nextUrl.searchParams.get('pageSize'), 20, 100);
  const { items, total } = await listEntities(entityType, page, pageSize);
  return NextResponse.json({ entityType, items: items as unknown as Record<string, unknown>[], total, page, pageSize });
}
