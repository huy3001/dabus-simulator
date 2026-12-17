import { NextResponse, type NextRequest } from 'next/server';
import { listSchedules } from '@dabus-simulator/worker';
import type { AdminJobsResponse } from '@dabus-simulator/shared';
import { lastRunByJob, listJobRuns } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const raw = Number(req.nextUrl.searchParams.get('limit') ?? 50);
  const limit = Number.isInteger(raw) && raw > 0 ? Math.min(raw, 200) : 50;
  const [runs, lastRuns] = await Promise.all([listJobRuns(limit), lastRunByJob()]);
  const body: AdminJobsResponse = { schedules: await listSchedules(lastRuns), runs };
  return NextResponse.json(body);
}
