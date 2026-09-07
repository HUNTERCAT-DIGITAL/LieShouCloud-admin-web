/**
 * admin-web（桌面）备忘录化 P1 e2e：案件 12 详情 → 页签「客户接洽」→ 演示诉求 Drawer 只读验证正文流 + AI 分析卡。
 * 走真实后端（admin dev 21300 → gateway 9061 · admin/admin123 · tenant default）。
 * 与 mobile 共用同库同案件 12 → 全端共享验证；演示诉求 intake 10「备忘录冒烟-追讨货款」
 * （IMAGE 块 + TEXT 块 + 已完成 AI 分析 category=买卖合同纠纷）→ 用既有分析结果断言，不重新 POST AI。
 * 只读：不改数据、不删除。
 */
import { test, expect } from '@playwright/test';

const DEMO_TITLE = '备忘录冒烟-追讨货款';
const DEMO_TEXT_BLOCK = '已有 2024 年 3 月对账单与送货单，对方发过承诺函承诺 6 月底付款但未履行。';

test('admin 桌面：案件12 客户接洽 → 备忘录诉求 Drawer 正文流 TEXT + AI 分析卡（只读）', async ({ page }) => {
  // 登录（照 core-flows 写法：账号/手机号 + 密码 → 登 录 → legalmind 工作台）
  await page.goto('/login');
  await page.getByPlaceholder('账号 / 手机号').fill('admin');
  await page.getByPlaceholder('密码').fill('admin123');
  await page.getByRole('button', { name: /登\s*录/ }).click();
  await expect(page).toHaveURL(/\/legalmind\/workspace/, { timeout: 20000 });

  // 案件 12 详情（中元国际 · （2026）凌科诉字第004号）—— 与 mobile 同一案件
  await page.goto('/cases/12');
  await expect(page.locator('body')).toContainText('中元国际', { timeout: 20000 });

  // 页签「客户接洽」→ 诉求列表出现演示诉求（后端持久化 · 全端共享）
  await page.getByRole('tab', { name: '客户接洽' }).first().click();
  await expect(page.locator('body')).toContainText(DEMO_TITLE, { timeout: 15000 });

  // 点该行 → 右侧 Drawer（客户诉求 · 只读）
  await page.getByText(DEMO_TITLE, { exact: true }).first().click();
  const drawer = page.locator('.ant-drawer-content').first();
  await expect(drawer).toBeVisible({ timeout: 10000 });
  await expect(drawer.getByText('客户诉求', { exact: true })).toBeVisible({ timeout: 5000 });
  await expect(drawer.getByText(DEMO_TITLE, { exact: true })).toBeVisible({ timeout: 5000 });

  // 正文流 TEXT 块渲染（IMAGE 块也在场，图块不产出文本 → 用 img 验证）
  await expect(drawer.getByText(DEMO_TEXT_BLOCK, { exact: true })).toBeVisible({ timeout: 5000 });
  await expect(drawer.locator('img[alt*="图片"]')).toHaveCount(1);
  await page.waitForFunction(
    () => {
      const img = document.querySelector('.ant-drawer img[alt*="图片"]') as HTMLImageElement | null;
      return !!img && img.complete && img.naturalWidth > 0;
    },
    undefined,
    { timeout: 10000 }
  ).catch(() => {});

  // AI 分析卡出现 + category「买卖合同纠纷」（既有分析结果 · 不重新 POST）
  await expect(drawer.getByText('AI 分析', { exact: true })).toBeVisible({ timeout: 5000 });
  await expect(drawer.getByText('买卖合同纠纷', { exact: true })).toBeVisible({ timeout: 5000 });

  // 截图完整 Drawer：撑高视口使面板内容免内滚后截面板元素
  const layout = await page.evaluate(() => {
    const bodyEl = document.querySelector('.ant-drawer-body') as HTMLElement | null;
    if (!bodyEl) return null;
    return { top: bodyEl.getBoundingClientRect().top, sh: bodyEl.scrollHeight };
  });
  if (layout) {
    await page.setViewportSize({ width: 1600, height: Math.min(Math.ceil(layout.top + layout.sh + 60), 2200) });
    await page.waitForTimeout(500);
  }
  await page.locator('.ant-drawer-content-wrapper').first().screenshot({ path: '/tmp/intake-admin-drawer.png' });
});
