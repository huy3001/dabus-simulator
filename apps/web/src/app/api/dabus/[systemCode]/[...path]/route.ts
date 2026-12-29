import { handleDabus } from '@/lib/dabus/router';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ systemCode: string; path: string[] }> };

async function handler(req: Request, ctx: Ctx) {
  const { path } = await ctx.params;
  return handleDabus(req, path);
}

export { handler as GET, handler as POST, handler as PUT, handler as DELETE };
