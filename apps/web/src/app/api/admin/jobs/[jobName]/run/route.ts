import { NextResponse } from 'next/server';
import { enqueueJob, isJobName } from '@dabus-simulator/worker';
import type { ApiErrorResponse, RunJobResponse } from '@dabus-simulator/shared';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ jobName: string }> };

export async function POST(
  _req: Request,
  ctx: Ctx,
): Promise<NextResponse<RunJobResponse | ApiErrorResponse>> {
  const { jobName } = await ctx.params;
  if (!isJobName(jobName)) {
    return NextResponse.json({ error: 'Not Found', message: `Unknown job: ${jobName}` }, { status: 404 });
  }
  try {
    const jobId = await enqueueJob(jobName);
    return NextResponse.json({ queued: jobId !== null, jobId });
  } catch (err) {
    return NextResponse.json(
      { error: 'Enqueue failed', message: err instanceof Error ? err.message : String(err) },
      { status: 503 },
    );
  }
}
