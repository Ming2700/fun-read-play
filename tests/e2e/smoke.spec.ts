import { expect, test, type Page } from '@playwright/test';

/**
 * 主链路冒烟：首页 → 游戏 → 阅读 → 积分
 *
 * 约定：
 * - 每条用例都挂 pageerror 监听，任何未捕获的运行时异常即判定失败（`expect(errors).toEqual([])`）
 * - 断言只依赖可读文案与 URL，不依赖 Tailwind class，避免样式重构把测试打红
 */

/** 收集页面未捕获异常；返回的数组在用例末尾统一断言为空 */
function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test.describe('主链路冒烟', () => {
  test('1. 首页可用：标题、游戏与书架入口', async ({ page }) => {
    const errors = collectPageErrors(page);

    await page.goto('/');

    await expect(page).toHaveTitle(/Fun Read Play/);
    // 顶部导航的「游戏」「书架」入口
    await expect(page.getByRole('link', { name: '游戏', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: '书架', exact: true })).toBeVisible();
    // 首页自身的分区标题
    await expect(page.getByRole('heading', { name: '小游戏', level: 2 })).toBeVisible();
    await expect(page.getByRole('heading', { name: '书架', level: 2 })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('2. 游戏列表 → 进入 2048', async ({ page }) => {
    const errors = collectPageErrors(page);

    await page.goto('/games');
    await expect(page.getByRole('heading', { name: '小游戏', level: 1 })).toBeVisible();

    await page.getByRole('link', { name: /2048/ }).first().click();

    await expect(page).toHaveURL(/\/games\/2048$/);
    await expect(page.getByRole('heading', { name: '规则' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '操作与计分' })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('3. 2048 可交互：方向键不报错，得分元素存在', async ({ page }) => {
    const errors = collectPageErrors(page);

    await page.goto('/games/2048');

    const board = page.getByRole('region', { name: '2048 游戏' });
    await expect(board).toBeVisible();

    // 得分 / 步数两个统计块
    const scoreLabel = board.getByText('得分', { exact: true });
    await expect(scoreLabel).toBeVisible();
    const scoreValue = scoreLabel.locator('xpath=following-sibling::p[1]');
    await expect(scoreValue).toHaveText(/^\d+$/);
    await expect(board.getByText('步数', { exact: true })).toBeVisible();

    // 客户端挂载后会随机补两个方块（SSR 首帧是空盘），等它出现再操作
    const tiles = board.locator('div.grid > div');
    await expect(tiles).toHaveCount(16);
    await expect(tiles.filter({ hasText: /^\d+$/ })).toHaveCount(2);

    // 四个方向各走一次：不校验分数变化（随机局面可能无位移），只校验不抛错
    for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
      await page.keyboard.press(key);
    }
    await expect(scoreValue).toHaveText(/^\d+$/);
    await expect(board).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('4. 书架 → 目录 → 阅读', async ({ page }) => {
    const errors = collectPageErrors(page);

    await page.goto('/read');
    await expect(page.getByRole('heading', { name: '书架', level: 1 })).toBeVisible();

    await page
      .getByRole('link', { name: /西游记/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/read\/xiyouji$/);
    await expect(page.getByRole('heading', { name: '西游记', level: 1 })).toBeVisible();

    // 目录：西游记共 100 回
    const chapterLinks = page.locator('a[href^="/read/xiyouji/"]');
    await expect(chapterLinks).toHaveCount(100);

    await chapterLinks.first().click();
    await expect(page).toHaveURL(/\/read\/xiyouji\/1$/);

    // 正文可见：章节标题 + 多个段落
    await expect(page.getByRole('heading', { level: 1 })).toContainText('第一回');
    const paragraphs = page.locator('article .prose-cn p');
    await expect(paragraphs.first()).toBeVisible();
    expect(await paragraphs.count()).toBeGreaterThan(3);

    expect(errors).toEqual([]);
  });

  test('5. 阅读翻章：「下一回」后 URL 与标题变化', async ({ page }) => {
    const errors = collectPageErrors(page);

    await page.goto('/read/xiyouji/1');

    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toBeVisible();
    const firstTitle = await heading.innerText();

    await page.getByRole('link', { name: /下一回/ }).click();

    await expect(page).toHaveURL(/\/read\/xiyouji\/2$/);
    await expect(heading).not.toHaveText(firstTitle);
    await expect(page.getByText(/第 2 回 \/ 共 100 回/)).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('6. 积分链路：/profile 渲染积分余额与成就', async ({ page }) => {
    const errors = collectPageErrors(page);

    await page.goto('/profile');

    await expect(page.getByRole('heading', { name: '我的', level: 1 })).toBeVisible();
    const balanceLabel = page.getByText('积分余额', { exact: true });
    await expect(balanceLabel).toBeVisible();

    // 余额占位「—」被真实数字替换，说明 /api/v1/points 已返回
    await expect(balanceLabel.locator('xpath=following-sibling::div[1]')).toHaveText(/^\d+$/);

    await expect(page.getByRole('heading', { name: '成就', level: 2 })).toBeVisible();
    await expect(page.getByText(/共 \d+ 个/)).toBeVisible();
    await expect(page.getByText('已解锁成就', { exact: true })).toBeVisible();

    expect(errors).toEqual([]);
  });
});
