/**
 * 统一结构化日志
 *
 * 目标：生产环境每一行日志都是可被机器解析的 JSON，且不泄露敏感信息。
 *
 * 设计要点
 * 1. 输出到 stdout（Docker / systemd journal 直接收集），不写文件
 * 2. 固定字段：ts / level / module / msg / requestId / readerId / code / durationMs
 * 3. 敏感字段脱敏：键名命中敏感词 → 整值替换；值里的手机号 → 掩码
 * 4. 错误对象只保留 name/message/stack（stack 仅在非生产环境输出）
 * 5. 级别由 LOG_LEVEL 控制，默认 info；test 环境默认 silent
 * 6. child(bindings) 生成带上下文的子 logger，避免每次重复传 requestId
 *
 * 字段规范与排查手册见 docs/OBSERVABILITY.md
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

const LEVEL_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100
};

/** 键名命中即整体替换 */
const SENSITIVE_KEY = /pass(word)?|pwd|token|secret|api[-_]?key|authorization|cookie|session|phone|mobile/i;

/** 值脱敏规则 */
const REDACTORS: { test: RegExp; replace: (m: string) => string }[] = [
  // 中国大陆手机号：保留前 3 后 2
  { test: /^1[3-9]\d{9}$/, replace: (m) => `${m.slice(0, 3)}****${m.slice(-2)}` },
  // Bearer token
  { test: /^Bearer\s+\S+$/i, replace: () => 'Bearer ***' },
  // 长十六进制串（会话 token）
  { test: /^[a-f0-9]{24,}$/i, replace: () => '***' }
];

function maskValue(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (depth > 6) return '[depth-limit]';

  if (typeof value === 'string') {
    for (const r of REDACTORS) {
      if (r.test.test(value)) return r.replace(value);
    }
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Error) return serializeError(value);
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => maskValue(v, depth + 1));

  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEY.test(k) ? '***' : maskValue(v, depth + 1);
    }
    return out;
  }
  return String(value);
}

function serializeError(err: Error): Record<string, unknown> {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    name: err.name,
    message: err.message,
    // 生产不输出堆栈，避免路径与内部结构泄漏
    ...(isProd ? {} : { stack: err.stack })
  };
}

function resolveLevel(): LogLevel {
  if (process.env.NODE_ENV === 'test') return (process.env.LOG_LEVEL as LogLevel) || 'silent';
  return (process.env.LOG_LEVEL as LogLevel) || 'info';
}

export interface LogContext {
  module?: string;
  requestId?: string;
  readerId?: string;
  code?: string;
  durationMs?: number;
  [key: string]: unknown;
}

export interface Logger {
  debug(msg: string, ctx?: LogContext): void;
  info(msg: string, ctx?: LogContext): void;
  warn(msg: string, ctx?: LogContext): void;
  error(msg: string, ctx?: LogContext & { err?: unknown }): void;
  child(bindings: LogContext): Logger;
}

/** 供测试断言用：最近的日志（内存环形缓冲，仅保留 200 条） */
export const logBuffer: Record<string, unknown>[] = [];

function emit(level: LogLevel, base: LogContext, msg: string, ctx?: LogContext & { err?: unknown }) {
  if (LEVEL_WEIGHT[level] < LEVEL_WEIGHT[resolveLevel()]) return;

  const entry: Record<string, unknown> = {
    ts: new Date().toISOString(),
    level,
    ...(base.module ? { module: base.module } : {}),
    ...(base.requestId ? { requestId: base.requestId } : {}),
    ...(base.readerId ? { readerId: base.readerId } : {}),
    msg
  };

  // 合并上下文（base 优先，避免子 logger 被覆盖）
  for (const [k, v] of Object.entries(ctx || {})) {
    if (k === 'err') continue;
    if (entry[k] === undefined) {
      // 顶层键同样要过敏感词检查，否则 password/token 会以明文落到日志里
      entry[k] = SENSITIVE_KEY.test(k) ? '***' : maskValue(v);
    }
  }

  if (ctx?.err) {
    entry.err = ctx.err instanceof Error ? serializeError(ctx.err) : maskValue(ctx.err);
  }

  logBuffer.push(entry);
  if (logBuffer.length > 200) logBuffer.shift();

  // stdout 单行 JSON，便于采集
  const line = JSON.stringify(entry);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export function createLogger(bindings: LogContext = {}): Logger {
  return {
    debug: (msg, ctx) => emit('debug', bindings, msg, ctx),
    info: (msg, ctx) => emit('info', bindings, msg, ctx),
    warn: (msg, ctx) => emit('warn', bindings, msg, ctx),
    error: (msg, ctx) => emit('error', bindings, msg, ctx),
    child: (extra) => createLogger({ ...bindings, ...extra })
  };
}

/** 默认 logger，模块内用 logger.child({ module: 'x' }) 细化 */
export const logger = createLogger();

/** 生成请求 ID（短、可读、够用） */
export function newRequestId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `req_${Date.now().toString(36)}_${rand}`;
}

/** 测试用：清空缓冲 */
export function resetLogBuffer(): void {
  logBuffer.length = 0;
}
