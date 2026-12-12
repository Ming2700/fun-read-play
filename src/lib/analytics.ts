/**
 * 埋点抽象
 *
 * MVP：输出到 console（可关）。未来接 Plausible / Umami / 自建采集时，
 * 只需替换本文件里的 sink，调用方无需改动。
 *
 * 隐私：只上报行为名与最小上下文，不含任何个人信息。
 */

export type AnalyticsEvent =
  | 'page.view'
  | 'game.start'
  | 'game.finish'
  | 'game.abandon'
  | 'chapter.open'
  | 'chapter.finish'
  | 'points.earn'
  | 'achievement.unlock';

type Props = Record<string, string | number | boolean | undefined>;

const sink: Props[] = [];
const enabled = (process.env.NEXT_PUBLIC_ANALYTICS ?? 'console') !== 'noop';

export function trackEvent(event: AnalyticsEvent, props: Props = {}): void {
  if (!enabled) return;
  const payload = { event, at: new Date().toISOString(), ...props };
  sink.push(payload);
  if (sink.length > 200) sink.shift();
  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line no-console
    console.debug('[track]', payload);
  }
}

/** 测试与调试用 */
export function recentEvents(): Props[] {
  return [...sink];
}

export function resetEvents(): void {
  sink.length = 0;
}
