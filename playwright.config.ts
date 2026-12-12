import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright E2E 配置
 *
 * 只跑 chromium：CI 与本地各少装两个浏览器，启动时间与磁盘占用都砍掉 2/3。
 * 端口默认 3100；本地验证时若该端口已被占用，可用 `E2E_PORT=3102 npm run test:e2e`
 * 换端口，默认值保持不变（CI 与文档均按 3100）。
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);
const BASE_URL = `http://127.0.0.1:${PORT}`;

/**
 * 可选：指向本机已有的 Chrome/Chromium，跳过 `npx playwright install chromium`。
 * 仅在浏览器下载受限的环境（内网、无外网 CI 缓存）临时救急用，CI 与默认流程仍走官方安装。
 */
const CHROMIUM_PATH = process.env.E2E_CHROMIUM_PATH;

export default defineConfig({
  testDir: './tests/e2e',
  // 用例之间共享同一台 Next server 与同一个 SQLite，串行执行最稳（也更快）
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'test-results',
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai'
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(CHROMIUM_PATH ? { launchOptions: { executablePath: CHROMIUM_PATH } } : {})
      }
    }
  ],
  webServer: {
    // 迁移 + 导入内容 + 生产构建 + 启动，全部串起来（见 scripts/e2e-prepare.sh）
    command: 'bash scripts/e2e-prepare.sh',
    url: `${BASE_URL}/api/v1/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    stdout: 'pipe',
    stderr: 'pipe',
    env: {
      PORT: String(PORT),
      // E2E 用独立数据库，不污染本地开发库
      DATABASE_FILE: process.env.E2E_DATABASE_FILE ?? './data/e2e.db'
    }
  }
});
