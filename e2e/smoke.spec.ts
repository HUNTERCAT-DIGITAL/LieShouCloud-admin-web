/**
 * 通用冒烟 e2e（端自身骨架 · 与任何客户无关）.
 *
 * 只断言「未登录守卫 + 登录页骨架」这类通用能力；客户业务链路 e2e 放客户仓。
 * 运行：npx playwright test e2e/smoke.spec.ts（playwright.config.ts 自带 vite dev 21300）
 */
import { expect, test } from '@playwright/test';

test('未登录访问 /home 跳登录页', async ({ page }) => {
  await page.goto('/home');
  await expect(page).toHaveURL(/\/login/, { timeout: 15000 });
});

test('登录页渲染出密码登录表单', async ({ page }) => {
  await page.goto('/login');
  await expect(page.locator('input[type="password"]')).toBeVisible({ timeout: 15000 });
});
