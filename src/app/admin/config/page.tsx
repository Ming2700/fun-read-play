export default function Page() {
  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold">配置与开关</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">环境变量与 Feature Flag 只读展示，敏感项脱敏（Phase 4.7）</p>
      </header>
      <div className="rounded-2xl border border-dashed border-[rgb(var(--line))] px-4 py-10 text-center text-sm text-[rgb(var(--muted))]">
        建设中 —— 该项在 Phase 4 后续 PR 中实现
      </div>
    </div>
  );
}
