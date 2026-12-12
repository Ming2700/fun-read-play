/**
 * Next.js instrumentation hook（服务端启动时执行一次）
 *
 * 作用：在应用开始服务之前做配置校验，缺配置就 fail fast，
 * 而不是等第一个请求进来才在深层调用栈里报错。
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  const { assertConfig } = await import('./lib/config');
  const { logger } = await import('./lib/logger');

  try {
    const cfg = assertConfig();
    logger.child({ module: 'boot' }).info('config validated', {
      env: cfg.NODE_ENV,
      logLevel: cfg.LOG_LEVEL,
      slowMs: cfg.SLOW_REQUEST_MS
    });
  } catch (e) {
    // 配置错误必须让进程起不来，而不是降级运行
    logger.child({ module: 'boot' }).error('config invalid', { code: 'config_invalid', err: e });
    throw e;
  }
}
