/**
 * 配置管理
 *
 * 目标：
 * 1. 启动即校验，缺关键配置时 fail fast，而不是跑到一半才炸
 * 2. 区分「公开配置」（可进客户端）与「敏感配置」（仅服务端，永不打印）
 * 3. 提供带默认值的强类型访问器，避免到处 process.env.xxx || 'default'
 *
 * 分层：development / test / production，通过 NODE_ENV 判定
 * 文档：docs/CONFIGURATION.md
 */
import { z } from 'zod';

/** 服务端配置（含敏感项） */
const serverSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_FILE: z.string().min(1).default('./data/app.db'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).default('info'),
  SLOW_REQUEST_MS: z.coerce.number().int().min(50).max(60_000).default(500),
  // 敏感项：只校验存在性，永不写入日志
  ADMIN_PASSWORD: z.string().optional()
});

/** 公开配置（NEXT_PUBLIC_ 前缀，会打进客户端包） */
const publicSchema = z.object({
  NEXT_PUBLIC_SITE_NAME: z.string().default('Fun Read Play'),
  NEXT_PUBLIC_SITE_URL: z.string().url().default('http://localhost:3000'),
  NEXT_PUBLIC_FEATURE_FLAGS: z.string().default(''),
  NEXT_PUBLIC_ANALYTICS: z.enum(['console', 'noop']).default('console')
});

export type ServerConfig = z.infer<typeof serverSchema>;
export type PublicConfig = z.infer<typeof publicSchema>;

export interface ConfigIssue {
  key: string;
  message: string;
}

export interface ConfigResult {
  ok: boolean;
  server: ServerConfig | null;
  public: PublicConfig | null;
  issues: ConfigIssue[];
}

/** 敏感键名：任何日志/错误信息都不得包含其值 */
export const SENSITIVE_KEYS = ['ADMIN_PASSWORD', 'DATABASE_FILE'] as const;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ConfigResult {
  const issues: ConfigIssue[] = [];

  const serverParsed = serverSchema.safeParse(env);
  if (!serverParsed.success) {
    for (const issue of serverParsed.error.issues) {
      issues.push({ key: issue.path.join('.'), message: issue.message });
    }
  }

  const publicParsed = publicSchema.safeParse(env);
  if (!publicParsed.success) {
    for (const issue of publicParsed.error.issues) {
      issues.push({ key: issue.path.join('.'), message: issue.message });
    }
  }

  return {
    ok: issues.length === 0,
    server: serverParsed.success ? serverParsed.data : null,
    public: publicParsed.success ? publicParsed.data : null,
    issues
  };
}

/** 生产环境必须显式提供的配置（缺失即启动失败） */
const REQUIRED_IN_PRODUCTION = ['DATABASE_FILE'] as const;

export function assertConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const result = loadConfig(env);
  const missing: ConfigIssue[] = [];

  if (env.NODE_ENV === 'production') {
    for (const key of REQUIRED_IN_PRODUCTION) {
      if (!env[key]) missing.push({ key, message: '生产环境必须显式配置' });
    }
  }

  const allIssues = [...result.issues, ...missing];
  if (allIssues.length || !result.server) {
    // 只打印键名与原因，绝不打印值
    const summary = allIssues.map((i) => `  - ${i.key}: ${i.message}`).join('\n');
    throw new Error(`配置校验失败，请检查 .env：\n${summary}`);
  }
  return result.server;
}

/** 供健康检查/诊断页展示：只显示键名与是否存在，不显示值 */
export function describeConfig(env: NodeJS.ProcessEnv = process.env) {
  const result = loadConfig(env);
  const keys = [...Object.keys(serverSchema.shape), ...Object.keys(publicSchema.shape)];
  return {
    ok: result.ok,
    environment: env.NODE_ENV ?? 'development',
    entries: keys.map((k) => ({
      key: k,
      present: env[k] !== undefined && env[k] !== '',
      sensitive: (SENSITIVE_KEYS as readonly string[]).includes(k)
    })),
    issues: result.issues
  };
}
