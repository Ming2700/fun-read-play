/**
 * 领域事件总线（进程内，MVP 用）
 *
 * 目的：让「积分 / 成就 / 埋点 / 未来的排行榜」与业务解耦。
 * 业务代码只负责 emit，订阅者各自处理，互不阻塞（同步执行，异常隔离）。
 *
 * 事件契约见 docs/EXTENSIBILITY.md#事件
 * 未来接消息队列时，只需替换 emit 的实现为 publish，订阅方改为消费者。
 */

export type DomainEvent =
  | { type: 'game.started'; gameId: string; readerId: string }
  | { type: 'game.completed'; gameId: string; readerId: string; score: number }
  | { type: 'chapter.read'; bookId: string; chapterIdx: number; readerId: string }
  | { type: 'reading.progress'; bookId: string; chapterIdx: number; percent: number; readerId: string }
  | { type: 'achievement.unlocked'; achievementId: string; readerId: string }
  | { type: 'points.changed'; readerId: string; delta: number; reason: string; balance: number };

type Handler = (event: DomainEvent) => void;

const handlers = new Map<DomainEvent['type'], Handler[]>();

export function on<T extends DomainEvent['type']>(
  type: T,
  handler: (event: Extract<DomainEvent, { type: T }>) => void
): () => void {
  const list = handlers.get(type) ?? [];
  list.push(handler as Handler);
  handlers.set(type, list);
  return () => {
    const current = handlers.get(type) ?? [];
    handlers.set(
      type,
      current.filter((h) => h !== handler)
    );
  };
}

export function emit(event: DomainEvent): void {
  const list = handlers.get(event.type) ?? [];
  for (const handler of list) {
    try {
      handler(event);
    } catch (e) {
      // 订阅者失败不能影响主流程
      console.error(`[events] handler failed for ${event.type}:`, e);
    }
  }
}

/** 测试用：清空所有订阅 */
export function resetHandlers(): void {
  handlers.clear();
}
