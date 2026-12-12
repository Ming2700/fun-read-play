/**
 * 指标注册表（Prometheus 文本格式，零依赖）
 *
 * 为什么自己写：MVP 只需 counter/gauge/histogram 三种，引入 prom-client 会增加
 * 依赖与体积。格式遵循 Prometheus exposition format 0.0.4，可直接被抓取。
 *
 * 线程安全：单进程 Node，Map 操作天然串行。
 */
export type MetricType = 'counter' | 'gauge' | 'histogram';

interface MetricDef {
  name: string;
  help: string;
  type: MetricType;
  /** 标签名列表 */
  labels: string[];
}

interface Series {
  labels: Record<string, string>;
  value: number;
  /** histogram 用：各桶计数与总和 */
  buckets?: number[];
  sum?: number;
  count?: number;
}

const defs = new Map<string, MetricDef>();
const series = new Map<string, Map<string, Series>>();

/** histogram 桶（毫秒） */
const HIST_BUCKETS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];

function keyOf(labels: Record<string, string>, labelNames: string[]): string {
  return labelNames.map((n) => `${n}="${labels[n] ?? ''}"`).join(',');
}

export function defineCounter(name: string, help: string, labels: string[] = []): void {
  defs.set(name, { name, help, type: 'counter', labels });
  series.set(name, new Map());
}

export function defineGauge(name: string, help: string, labels: string[] = []): void {
  defs.set(name, { name, help, type: 'gauge', labels });
  series.set(name, new Map());
}

export function defineHistogram(name: string, help: string, labels: string[] = []): void {
  defs.set(name, { name, help, type: 'histogram', labels });
  series.set(name, new Map());
}

export function inc(name: string, labels: Record<string, string> = {}, delta = 1): void {
  const def = defs.get(name);
  if (!def) return;
  const map = series.get(name)!;
  const key = keyOf(labels, def.labels);
  const cur = map.get(key) ?? { labels, value: 0 };
  cur.value += delta;
  map.set(key, cur);
}

export function set(name: string, value: number, labels: Record<string, string> = {}): void {
  const def = defs.get(name);
  if (!def) return;
  const map = series.get(name)!;
  const key = keyOf(labels, def.labels);
  map.set(key, { labels, value });
}

export function observe(name: string, valueMs: number, labels: Record<string, string> = {}): void {
  const def = defs.get(name);
  if (!def) return;
  const map = series.get(name)!;
  const key = keyOf(labels, def.labels);
  const cur =
    map.get(key) ?? { labels, value: 0, buckets: HIST_BUCKETS.map(() => 0), sum: 0, count: 0 };

  cur.buckets = cur.buckets ?? HIST_BUCKETS.map(() => 0);
  for (let i = 0; i < HIST_BUCKETS.length; i++) {
    if (valueMs <= HIST_BUCKETS[i]!) cur.buckets[i]! += 1;
  }
  cur.sum = (cur.sum ?? 0) + valueMs;
  cur.count = (cur.count ?? 0) + 1;
  map.set(key, cur);
}

/** 输出 Prometheus 文本格式 */
export function render(): string {
  const lines: string[] = [];

  for (const def of defs.values()) {
    const map = series.get(def.name);
    if (!map || map.size === 0) continue;

    lines.push(`# HELP ${def.name} ${def.help}`);
    lines.push(`# TYPE ${def.name} ${def.type}`);

    for (const s of map.values()) {
      const lbl =
        def.labels.length > 0
          ? `{${def.labels.map((n) => `${n}="${s.labels[n] ?? ''}"`).join(',')}}`
          : '';

      if (def.type === 'histogram') {
        const buckets = s.buckets ?? [];
        for (let i = 0; i < HIST_BUCKETS.length; i++) {
          const b = HIST_BUCKETS[i]!;
          const inner = def.labels.map((n) => `${n}="${s.labels[n] ?? ''}"`).concat(`le="${b}"`);
          lines.push(`${def.name}_bucket{${inner.join(',')}} ${buckets[i] ?? 0}`);
        }
        const innerInf = def.labels.map((n) => `${n}="${s.labels[n] ?? ''}"`).concat('le="+Inf"');
        lines.push(`${def.name}_bucket{${innerInf.join(',')}} ${s.count ?? 0}`);
        lines.push(`${def.name}_sum${lbl} ${(s.sum ?? 0).toFixed(3)}`);
        lines.push(`${def.name}_count${lbl} ${s.count ?? 0}`);
      } else {
        lines.push(`${def.name}${lbl} ${s.value}`);
      }
    }
    lines.push('');
  }

  return lines.join('\n');
}

/** 测试用 */
export function resetMetrics(): void {
  for (const [name] of defs) series.set(name, new Map());
}
