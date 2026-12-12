import { NextResponse } from 'next/server';
import { z } from 'zod';
import { logger } from '@/lib/logger';
import { ok, fromZod, guard } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  message: z.string().max(300),
  digest: z.string().max(64).optional(),
  path: z.string().max(200).optional()
});

/** 前端错误上报：只记录摘要，不采集用户数据 */
export async function POST(req: Request) {
  return guard(async () => {
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fromZod(parsed.error);

    logger.child({ module: 'client' }).error('client error', {
      code: 'client_error',
      ...parsed.data
    });
    return ok({ received: true });
  }, { route: 'client-error' });
}
