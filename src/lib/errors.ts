/**
 * 统一错误码
 *
 * 目的：前端能稳定判断错误类型，而不是靠字符串匹配。
 * 约定：
 * - code 是稳定的机器标识，永不因文案改动而变
 * - message 是给开发者的英文/中文简短描述
 * - userMessage 是给最终用户看的中文提示，不含技术细节
 * - HTTP 状态码由 code 决定，避免各处硬编码
 *
 * 新增错误码：在这里加一条，同步 docs/API.md 的错误码表（QA 的契约测试会检查）
 */

export const ERROR_CODES = {
  VALIDATION_ERROR: 'validation_error',
  NO_READER: 'no_reader',
  NOT_FOUND: 'not_found',
  BAD_INDEX: 'bad_index',
  UNKNOWN_GAME: 'unknown_game',
  FORBIDDEN: 'forbidden',
  CONFLICT: 'conflict',
  RATE_LIMITED: 'rate_limited',
  INTERNAL_ERROR: 'internal_error'
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

interface CodeSpec {
  status: number;
  userMessage: string;
}

const SPEC: Record<ErrorCode, CodeSpec> = {
  validation_error: { status: 422, userMessage: '提交的内容不符合要求，请检查后重试' },
  no_reader: { status: 401, userMessage: '身份信息缺失，刷新页面后重试' },
  not_found: { status: 404, userMessage: '内容不存在或已被移除' },
  bad_index: { status: 422, userMessage: '章节序号不正确' },
  unknown_game: { status: 404, userMessage: '这个游戏不存在' },
  forbidden: { status: 403, userMessage: '没有权限执行这个操作' },
  conflict: { status: 409, userMessage: '数据已被修改，请刷新后重试' },
  rate_limited: { status: 429, userMessage: '操作太频繁了，休息一下再试' },
  internal_error: { status: 500, userMessage: '服务器出了点问题，稍后再试' }
};

export function statusOf(code: ErrorCode): number {
  return SPEC[code]?.status ?? 500;
}

export function userMessageOf(code: ErrorCode): string {
  return SPEC[code]?.userMessage ?? SPEC.internal_error.userMessage;
}

/** 业务异常：throw 后由 guard 统一转成错误响应 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;
  readonly expose: boolean;

  constructor(code: ErrorCode, message?: string, details?: unknown) {
    super(message || code);
    this.name = 'AppError';
    this.code = code;
    this.status = statusOf(code);
    this.details = details;
    // 5xx 不把内部细节透给用户
    this.expose = this.status < 500;
  }
}

/** 把任意异常收敛成错误码（未知异常一律 internal_error） */
export function toAppError(e: unknown): AppError {
  if (e instanceof AppError) return e;
  if (e instanceof Error) return new AppError('internal_error', e.message);
  return new AppError('internal_error', String(e));
}
