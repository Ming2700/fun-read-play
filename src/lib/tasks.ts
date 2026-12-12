/**
 * 任务调度抽象
 *
 * MVP：同步执行（适合内容导入、完整性校验这类短任务）。
 * 未来：换成队列（BullMQ / 云函数 / cron），实现同一接口即可。
 *
 * 已有任务（scripts/）：db:migrate、db:seed、content:verify
 */
export type TaskName = 'content.import' | 'content.verify' | 'cache.warm';

export interface TaskResult {
  ok: boolean;
  durationMs: number;
  detail?: unknown;
  error?: string;
}

export interface TaskRunner {
  run(name: TaskName, payload?: unknown): Promise<TaskResult>;
  list(): TaskName[];
}

const handlers = new Map<TaskName, (payload?: unknown) => Promise<unknown>>();

export function registerTask(name: TaskName, fn: (payload?: unknown) => Promise<unknown>): void {
  handlers.set(name, fn);
}

export const runner: TaskRunner = {
  async run(name, payload) {
    const started = Date.now();
    const fn = handlers.get(name);
    if (!fn) {
      return { ok: false, durationMs: 0, error: `任务未注册: ${name}` };
    }
    try {
      const detail = await fn(payload);
      return { ok: true, durationMs: Date.now() - started, detail };
    } catch (e) {
      return { ok: false, durationMs: Date.now() - started, error: (e as Error).message };
    }
  },
  list() {
    return Array.from(handlers.keys());
  }
};
