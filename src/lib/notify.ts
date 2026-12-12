/**
 * 通知抽象
 *
 * MVP 不实现真实渠道（无邮件/短信服务），只提供接口与 noop 实现，
 * 避免业务代码将来需要大改。
 *
 * 未来接入：邮件（Resend/SES）、站内信（notifications 表）、企业微信机器人
 */
export interface Notification {
  channel: 'email' | 'inapp' | 'webhook';
  to: string;
  title: string;
  body: string;
  meta?: Record<string, unknown>;
}

export interface Notifier {
  send(n: Notification): Promise<{ ok: boolean; error?: string }>;
}

/** 默认实现：只记录，不发送 */
export const notifier: Notifier = {
  async send(n) {
    const { logger } = await import('./logger');
    logger.child({ module: 'notify' }).info('notification skipped (noop)', {
      channel: n.channel,
      to: n.to.replace(/^(.{2}).*(@.*)?$/, '$1***$2'),
      title: n.title
    });
    return { ok: true };
  }
};
