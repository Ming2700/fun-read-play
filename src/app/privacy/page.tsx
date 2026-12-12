import Link from 'next/link';

export const metadata = {
  title: '隐私政策',
  description: 'Fun Read Play 收集哪些数据、如何使用、如何删除。'
};

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-5">
      <nav className="text-sm text-[rgb(var(--muted))]">
        <Link href="/" className="hover:underline">首页</Link>
        <span className="px-1.5">/</span>
        <span>隐私政策</span>
      </nav>

      <h1 className="text-2xl font-bold">隐私政策</h1>
      <p className="text-xs text-[rgb(var(--muted))]">最后更新：2026-12-12</p>

      <div className="space-y-5 text-[15px] leading-relaxed">
        <section>
          <h2 className="mb-2 font-semibold">一句话</h2>
          <p className="text-[rgb(var(--muted))]">
            不注册也能用全部功能。我们只保存「你的匿名标识 + 你产生的数据」，不收集姓名、手机号、邮箱、位置。
          </p>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">收集什么</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[rgb(var(--line))] text-left text-xs text-[rgb(var(--muted))]">
                <th className="py-1.5">数据</th>
                <th className="py-1.5">来源</th>
                <th className="py-1.5">用途</th>
              </tr>
            </thead>
            <tbody className="text-[rgb(var(--muted))]">
              <tr className="border-b border-[rgb(var(--line))]">
                <td className="py-1.5">匿名读者 ID</td>
                <td className="py-1.5">浏览器本地生成</td>
                <td className="py-1.5">关联你的阅读进度、积分、收藏</td>
              </tr>
              <tr className="border-b border-[rgb(var(--line))]">
                <td className="py-1.5">阅读进度、游戏分数、积分流水</td>
                <td className="py-1.5">你使用功能时产生</td>
                <td className="py-1.5">让你能续读、看记录</td>
              </tr>
              <tr className="border-b border-[rgb(var(--line))]">
                <td className="py-1.5">收藏、书签、通知、偏好设置</td>
                <td className="py-1.5">你主动操作</td>
                <td className="py-1.5">提供对应功能</td>
              </tr>
              <tr>
                <td className="py-1.5">反馈内容（含可选联系方式）</td>
                <td className="py-1.5">你主动填写</td>
                <td className="py-1.5">处理你反馈的问题</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">不收集什么</h2>
          <ul className="list-disc space-y-1 pl-5 text-[rgb(var(--muted))]">
            <li>姓名、身份证、手机号、邮箱（除非你在反馈里自愿填写）</li>
            <li>精确位置、通讯录、相册</li>
            <li>第三方广告标识符</li>
            <li>页面上的任何输入内容（除反馈表单）</li>
          </ul>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">数据存在哪</h2>
          <p className="text-[rgb(var(--muted))]">
            全部存在本站自己的服务器（SQLite 数据库），不发送给任何第三方。
            站内没有第三方统计脚本、没有 CDN 追踪、没有广告。
          </p>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">日志</h2>
          <p className="text-[rgb(var(--muted))]">
            服务端记录访问日志用于排查故障，包含请求路径、耗时、请求 ID。
            <strong className="text-[rgb(var(--ink))]">
              日志里的敏感字段（密码、token、手机号）会被自动脱敏
            </strong>
            ，不记录请求体原文。
          </p>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">你的权利</h2>
          <ul className="list-disc space-y-1 pl-5 text-[rgb(var(--muted))]">
            <li>
              <strong className="text-[rgb(var(--ink))]">导出</strong>：在「我的 → 数据导出」下载你的全部数据（JSON）
            </li>
            <li>
              <strong className="text-[rgb(var(--ink))]">删除</strong>：在「我的 → 账号设置」注销账号，数据会被永久删除
            </li>
            <li>
              <strong className="text-[rgb(var(--ink))]">清除本机数据</strong>：清除浏览器 localStorage 即可重置匿名身份
            </li>
          </ul>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">Cookie</h2>
          <p className="text-[rgb(var(--muted))]">
            不使用 Cookie。登录状态与匿名标识都存在浏览器 localStorage 里，随请求头传递。
          </p>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">内容版权</h2>
          <p className="text-[rgb(var(--muted))]">
            站内小说均为公有领域作品（作者逝世逾 400 年），来源与校验信息见
            <a href="https://github.com/Ming2700/fun-read-play/blob/main/docs/CONTENT_SOURCES.md" className="mx-1 text-[rgb(var(--brand))] hover:underline">
              CONTENT_SOURCES.md
            </a>
            。
          </p>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">变更</h2>
          <p className="text-[rgb(var(--muted))]">
            政策有实质变更时会在公告栏通知。继续使用即视为接受新版本。
          </p>
        </section>
      </div>
    </article>
  );
}
