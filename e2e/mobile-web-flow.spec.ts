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

test('mobile-web 客户接洽真实化：登记诉求 → 刷新 → 记录仍在（V55 后端持久化）', async ({ page }) => {
  await login(page);
  const title = `e2e诉求-${Date.now()}`;
  // 直通客户接洽（/cases/12/stage/CLIENT_MEETING · IntakeModule）
  await page.goto(`${BASE}/cases/12/stage/CLIENT_MEETING`);
  await page.waitForTimeout(4000);
  await page.getByRole('button', { name: '登记诉求' }).first().click();
  await page.waitForTimeout(1500);
  // 全屏表单（移动端惯例：右上角添加 → 全屏单页表单 → 右上角保存）
  await page.getByPlaceholder('如：希望评估胜诉可能并出方案').fill(title);
  await page.getByRole('button', { name: '保存' }).click();
  // 保存后出现在列表
  await expect(page.locator('body')).toContainText(title, { timeout: 10000 });
  // 刷新 → 重新进 → 记录仍在（真实后端持久化证据）
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);
  await expect(page.locator('body')).toContainText(title, { timeout: 15000 });
  // 点诉求卡 → 全屏详情单页（移动端惯例）
  await page.getByText(title, { exact: true }).first().click();
  await page.waitForTimeout(1200);
  await expect(page.locator('body')).toContainText('诉求详情', { timeout: 5000 });
  await expect(page.getByText('诉求详情 / 背景', { exact: true })).toBeVisible({ timeout: 3000 });
  // 详情页删除（modal 确认）→ 返回列表 + 记录消失（清理 e2e 数据）
  await page.getByRole('button', { name: '删除诉求' }).click();
  await page.waitForTimeout(800);
  await page.locator('.ant-modal-confirm .ant-btn-dangerous').click();
  await page.waitForTimeout(2500);
  await expect(page.locator('body')).not.toContainText(title, { timeout: 8000 });
});
