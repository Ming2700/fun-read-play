/**
 * 审计事件
 *
 * 与「业务事件总线」的区别：
 * - events/bus 是进程内业务解耦（积分、成就、埋点）
 * - audit 是**持久化的合规留痕**，必须落库，用于事后追溯
 *
 * 必须记录的操作（见 docs/SYSTEM_GAPS.md）：
 * 内容导入、来源审核、feature flag 变更、管理操作、登录失败
 *
 * 只追加，不提供 update/delete 接口。
 */
import { exec, query } from './db';
import { logger } from './logger';

export type AuditAction =
  | 'content.import'
  | 'content.verify'
  | 'flag.toggle'
  | 'admin.login'
  | 'admin.login_failed'
  | 'config.change'
  | 'client.error';

export interface AuditInput {
  action: AuditAction;
  actor: string;
  targetType?: string;
  targetId?: string;
  result?: 'ok' | 'failed';
  detail?: Record<string, unknown>;
  requestId?: string;
}

export interface AuditEntry {
  id: number;
  action: string;
  actor: string;
  targetType: string | null;
  targetId: string | null;
  result: string;
  detail: Record<string, unknown> | null;
  requestId: string | null;
  createdAt: string;
}

/** 记一条审计事件；失败不抛异常（不能因为审计写失败而阻断主流程），但会记 error 日志 */
export function record(input: AuditInput): boolean {
  const now = new Date().toISOString();
  try {
    exec(
      `INSERT INTO audit_log(action, actor, target_type, target_id, result, detail_json, request_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.action,
        input.actor,
        input.targetType ?? null,
        input.targetId ?? null,
        input.result ?? 'ok',
        input.detail ? JSON.stringify(input.detail) : null,
        input.requestId ?? null,
        now
      ]
    );
    logger
      .child({ module: 'audit', ...(input.requestId ? { requestId: input.requestId } : {}) })
      .info('audit', {
        action: input.action,
        actor: input.actor,
        targetType: input.targetType,
        targetId: input.targetId,
        result: input.result ?? 'ok'
      });
    return true;
  } catch (e) {
    logger.child({ module: 'audit' }).error('audit write failed', {
      code: 'audit_write_failed',
      action: input.action,
      err: e
    });
    return false;
  }
}

/** 查询最近审计记录（管理后台将来用） */
export function recent(limit = 50, action?: AuditAction): AuditEntry[] {
  const rows = action
    ? query<{
        id: number;
        action: string;
        actor: string;
        target_type: string | null;
        target_id: string | null;
        result: string;
        detail_json: string | null;
        request_id: string | null;
        created_at: string;
      }>('SELECT * FROM audit_log WHERE action = ? ORDER BY id DESC LIMIT ?', [action, limit])
    : query<{
        id: number;
        action: string;
        actor: string;
        target_type: string | null;
        target_id: string | null;
        result: string;
        detail_json: string | null;
        request_id: string | null;
        created_at: string;
      }>('SELECT * FROM audit_log ORDER BY id DESC LIMIT ?', [limit]);

  return rows.map((r) => ({
    id: r.id,
    action: r.action,
    actor: r.actor,
    targetType: r.target_type,
    targetId: r.target_id,
    result: r.result,
    detail: r.detail_json ? JSON.parse(r.detail_json) : null,
    requestId: r.request_id,
    createdAt: r.created_at
  }));
}
