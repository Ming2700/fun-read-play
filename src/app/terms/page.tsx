import Link from 'next/link';

export const metadata = {
  title: '用户协议',
  description: 'Fun Read Play 的使用条款。'
};

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-5">
      <nav className="text-sm text-[rgb(var(--muted))]">
        <Link href="/" className="hover:underline">首页</Link>
        <span className="px-1.5">/</span>
        <span>用户协议</span>
      </nav>

      <h1 className="text-2xl font-bold">用户协议</h1>
      <p className="text-xs text-[rgb(var(--muted))]">最后更新：2026-12-12</p>

      <div className="space-y-5 text-[15px] leading-relaxed">
        <section>
          <h2 className="mb-2 font-semibold">1. 服务内容</h2>
          <p className="text-[rgb(var(--muted))]">
            本站提供小游戏与公版古典小说在线阅读，免费使用，无需注册即可体验全部核心功能。
          </p>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">2. 使用规范</h2>
          <p className="mb-1 text-[rgb(var(--muted))]">你同意不做以下事情：</p>
          <ul className="list-disc space-y-1 pl-5 text-[rgb(var(--muted))]">
            <li>用脚本刷分、刷积分、刷挑战奖励，或伪造成绩</li>
            <li>对本站发起超出正常使用频率的请求（有频率限制）</li>
            <li>尝试绕过权限校验访问后台或他人数据</li>
            <li>提交违法、侵权、恶意内容到反馈</li>
            <li>抓取全站内容用于商业用途</li>
          </ul>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">3. 账号</h2>
          <p className="text-[rgb(var(--muted))]">
            账号仅需用户名与密码。你对账号下的行为负责。
            发现异常可联系站长处理。账号可自行注销，注销后数据不可恢复。
          </p>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">4. 内容版权</h2>
          <p className="text-[rgb(var(--muted))]">
            站内小说为公有领域作品，可自由阅读。游戏为本站原创实现。
            站内代码以 MIT 协议开源，见
            <a href="https://github.com/Ming2700/fun-read-play" className="mx-1 text-[rgb(var(--brand))] hover:underline">
              GitHub 仓库
            </a>
            。
          </p>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">5. 免责</h2>
          <p className="text-[rgb(var(--muted))]">
            本站为个人维护的非商业项目，按「现状」提供，不承诺服务不中断。
            因服务中断、数据丢失造成的损失，本站不承担责任。
            <strong className="text-[rgb(var(--ink))]">
              重要数据请自行导出备份。
            </strong>
          </p>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">6. 变更与终止</h2>
          <p className="text-[rgb(var(--muted))]">
            本站可随时调整功能或停止服务，重大变更会提前公告。
            违反使用规范时，本站有权限制或封禁账号。
          </p>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">7. 适用法律</h2>
          <p className="text-[rgb(var(--muted))]">
            本协议适用中华人民共和国法律。
          </p>
        </section>
      </div>
    </article>
  );
}
