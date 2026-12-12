import { NextResponse } from 'next/server';
import { z } from 'zod';
import { logger } from '@/lib/logger';
import { ok, fromZod, guard } from '@/lib/http';
import { record as audit } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  message: z.string().max(300),
  digest: z.string().max(64).optional(),
  path: z.string().max(200).optional(),
  stack: z.string().max(2000).optional()
});

/**
 * 前端错误上报
 *
 * 双写：
 * 1. 结构化日志（实时排查，带 requestId）
 * 2. audit_log（可持久查询，action=client.error）
 *
 * 只收摘要与路径，不采集用户数据、不存完整 DOM。
 */
export async function POST(req: Request) {
  return guard(async () => {
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fromZod(parsed.error);

    const { message, digest, path, stack } = parsed.data;

    logger.child({ module: 'client' }).error('client error', {
      code: 'client_error',
      message,
      digest,
      path
    });

    // 持久化，便于事后按 digest/路径统计
    audit({
      action: 'client.error',
      actor: 'client:anonymous',
      targetType: 'page',
      targetId: path ?? 'unknown',
      result: 'failed',
      detail: { message, digest, stack: stack?.slice(0, 500) }
    });

    return ok({ received: true });
  }, { route: 'client-error' });
}
