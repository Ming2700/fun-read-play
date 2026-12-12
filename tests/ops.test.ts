import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const exists = (p: string) => fs.existsSync(p);
const read = (p: string) => fs.readFileSync(p, 'utf8');

describe('运维脚本', () => {
  it('备份脚本存在且可执行', () => {
    expect(exists('scripts/backup.sh')).toBe(true);
    const st = fs.statSync('scripts/backup.sh');
    expect(st.mode & 0o111).toBeGreaterThan(0);
  });

  it('恢复脚本存在且可执行', () => {
    expect(exists('scripts/restore.sh')).toBe(true);
    const st = fs.statSync('scripts/restore.sh');
    expect(st.mode & 0o111).toBeGreaterThan(0);
  });

  it('备份脚本有校验与轮转逻辑', () => {
    const s = read('scripts/backup.sh');
    expect(s).toContain('sqlite_master'); // 校验表数
    expect(s).toContain('mtime +'); // 轮转
    expect(s).toContain('exit 1'); // 失败退出
  });

  it('恢复脚本会先备份当前库', () => {
    const s = read('scripts/restore.sh');
    expect(s).toContain('before-restore');
    expect(s).toContain('cp "$DB"');
  });

  it('安全巡检脚本覆盖 7 项', () => {
    const s = read('scripts/security-check.sh');
    for (const n of ['依赖审计', 'Secret 扫描', '无障碍', '内容完整性', '.env', '数据库文件', '敏感配置']) {
      expect(s).toContain(n);
    }
  });

  it('安全巡检可跑通（退出码 0）', () => {
    expect(() =>
      execFileSync('bash', ['scripts/security-check.sh'], { stdio: 'pipe', timeout: 180_000 })
    ).not.toThrow();
  }, 200_000);
});

describe('运维文档', () => {
  it('备份文档含演练记录与检查清单', () => {
    const s = read('docs/BACKUP.md');
    expect(s).toContain('演练记录');
    expect(s).toContain('恢复后检查清单');
    expect(s).toContain('2026-12-12');
  });

  it('回滚文档含四层级与迁移原则', () => {
    const s = read('docs/ROLLBACK.md');
    expect(s).toContain('开关');
    expect(s).toContain('代码');
    expect(s).toContain('数据');
    expect(s).toContain('迁移只前进');
  });

  it('SLA 文档含 SLO 与巡检周期', () => {
    const s = read('docs/SLA.md');
    expect(s).toContain('99%');
    expect(s).toContain('每日');
    expect(s).toContain('每周');
    expect(s).toContain('每月');
  });

  it('告警文档含规则与分级', () => {
    const s = read('docs/ALERTING.md');
    expect(s).toContain('ServiceDown');
    expect(s).toContain('critical');
    expect(s).toContain('企业微信');
  });
});
