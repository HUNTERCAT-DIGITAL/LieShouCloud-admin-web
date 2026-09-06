/**
 * mobile-web（legalmind H5）e2e：登录 → 案件 → 办案进度当前阶段摘要卡（A 档动线下沉 H5）
 * 走真实后端（dev 21311 → gateway 9061 · admin/admin123 · tenant default）。
 * 注意：mobile-web 登录 placeholder = 「用户名 / 手机号」（与 admin-web「账号/手机号」不同）；提交走 form Enter。
 */
import { test, expect } from '@playwright/test';

const BASE = 'http://127.0.0.1:21311';

async function login(page: import('@playwright/test').Page) {
  await page.goto(`${BASE}/login`);
  await page.waitForTimeout(1500);
  await page.locator('input[type="text"], input:not([type])').first().fill('admin');
  await page.locator('input[type="password"]').fill('admin123');
  await page.locator('form').first().press('Enter');
  await page.waitForTimeout(4000);
}

test('mobile-web 登录 → 案件12 → 办案进度当前阶段摘要卡', async ({ page }) => {
  await login(page);
  await page.goto(`${BASE}/cases/12`);
  await page.waitForTimeout(4000);
  // 案件详情加载（案号可见）
  await expect(page.locator('body')).toContainText('中元国际', { timeout: 15000 });
  // 切办案进度 tab
  await page.getByText('办案进度', { exact: true }).first().click();
  await page.waitForTimeout(3000);
  // 当前阶段摘要卡（A 档动线下沉：阶段名 + 当前阶段 + 进度 + 直通按钮）
  await expect(page.getByText('进入本阶段办理', { exact: false }).first()).toBeVisible({ timeout: 10000 });
  await expect(page.getByText('当前阶段', { exact: true }).first()).toBeVisible({ timeout: 5000 });
});

test('mobile-web 预立项案件(READY)也显示摘要卡（案件6 回归）', async ({ page }) => {
  await login(page);
  await page.goto(`${BASE}/cases/6`);
  await page.waitForTimeout(4000);
  // 预立项案件（LKA-DEMO-002 某置业公司）· 第一阶段 READY
  await expect(page.locator('body')).toContainText('某置业公司', { timeout: 15000 });
  await page.getByText('办案进度', { exact: true }).first().click();
  await page.waitForTimeout(3000);
  // READY 也算当前可行动阶段 → 摘要卡显示（fix 75ba51c 回归）
  await expect(page.getByText('进入本阶段办理', { exact: false }).first()).toBeVisible({ timeout: 10000 });
});

test('mobile-web 摘要卡直通 → 阶段工作页', async ({ page }) => {
  await login(page);
  await page.goto(`${BASE}/cases/12`);
  await page.waitForTimeout(4000);
  await page.getByText('办案进度', { exact: true }).first().click();
  await page.waitForTimeout(2500);
  await page.getByText('进入本阶段办理', { exact: false }).first().click();
  await page.waitForTimeout(3500);
  // 应跳到阶段工作页（/cases/12/stage/CLIENT_MEETING · 客户接洽模块）
  await expect(page).toHaveURL(/\/cases\/12\/stage\//, { timeout: 10000 });
});
