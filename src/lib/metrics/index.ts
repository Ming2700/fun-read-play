/**
 * 应用指标定义与便捷函数
 */
import { defineCounter, defineGauge, defineHistogram, inc, observe, set } from './registry';

// ---- 定义 ----
defineCounter('frp_http_requests_total', 'HTTP 请求总数', ['route', 'status']);
defineHistogram('frp_http_request_duration_ms', 'HTTP 请求耗时', ['route']);
defineCounter('frp_rate_limited_total', '被限流的请求数', ['action']);
defineCounter('frp_db_queries_total', '数据库查询次数', ['op']);
defineGauge('frp_cache_size', '缓存条目数', []);
defineGauge('frp_cache_hit_rate', '缓存命中率（0-1）', []);
defineGauge('frp_books_total', '书籍总数', []);
defineGauge('frp_chapters_total', '章节总数', []);
defineGauge('frp_users_total', '注册用户数', []);
defineGauge('frp_readers_total', '匿名读者数', []);

// ---- 便捷函数 ----
export const metrics = {
  httpRequest(route: string, status: number, durationMs: number) {
    inc('frp_http_requests_total', { route, status: String(status) });
    observe('frp_http_request_duration_ms', durationMs, { route });
  },
  rateLimited(action: string) {
    inc('frp_rate_limited_total', { action });
  },
  dbQuery(op: string) {
    inc('frp_db_queries_total', { op });
  },
  cacheStats(size: number, hitRate: number) {
    set('frp_cache_size', size);
    set('frp_cache_hit_rate', hitRate);
  },
  contentCounts(books: number, chapters: number) {
    set('frp_books_total', books);
    set('frp_chapters_total', chapters);
  },
  peopleCounts(users: number, readers: number) {
    set('frp_users_total', users);
    set('frp_readers_total', readers);
  }
};

export { render } from './registry';
