/**
 * mobile-web（legalmind H5）e2e：登录 → 案件 → 办案进度当前阶段摘要卡（A 档动线下沉 H5）
 * 走真实后端（dev 21311 → gateway 9061 · admin/admin123 · tenant default）。
 * 注意：mobile-web 登录 placeholder = 「用户名 / 手机号」（与 admin-web「账号/手机号」不同）；提交走 form Enter。
 * P1 备忘录化：登记诉求用例改用备忘录正文流（标题 + 文字段落块）断言；末尾补 390 宽详情视觉截图（演示诉求 intake 10）。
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

test('mobile-web 客户接洽真实化：登记备忘录诉求（标题+正文段）→ 刷新持久 → 详情只验 AI 按钮 → 删除清理', async ({ page }) => {
  await login(page);
  const title = `e2e诉求-${Date.now()}`;
  const bodyText = `e2e备忘录正文段-${Date.now()}`;
  // 直通客户接洽（/cases/12/stage/CLIENT_MEETING · IntakeModule）
  await page.goto(`${BASE}/cases/12/stage/CLIENT_MEETING`);
  await page.waitForTimeout(4000);
  await page.getByRole('button', { name: '登记诉求' }).first().click();
  await page.waitForTimeout(1500);
  // 全屏备忘录块编辑器：标题（placeholder 不变）+ 文字段落块（正文 TextArea）
  await page.getByPlaceholder('如：希望评估胜诉可能并出方案').fill(title);
  await page.getByRole('button', { name: '文字段落' }).first().click();
  await page.getByPlaceholder('记录诉求内容…').fill(bodyText);
  // 右上保存 → 返回列表
  await page.getByRole('button', { name: '保存' }).first().click();
  await expect(page.locator('body')).toContainText(title, { timeout: 10000 });
  await expect(page.locator('body')).toContainText(bodyText, { timeout: 5000 });
  // 刷新 → 重新进 → 记录仍在（真实后端持久化证据）
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);
  await expect(page.locator('body')).toContainText(title, { timeout: 15000 });
  // 点诉求卡 → 全屏详情单页（备忘录化：不再有「诉求详情 / 背景」旧标题）
  await page.getByText(title, { exact: true }).first().click();
  await page.waitForTimeout(1500);
  await expect(page.getByText('诉求详情', { exact: true }).first()).toBeVisible({ timeout: 5000 });
  // 正文段文本在详情渲染 + 「AI 分析诉求」按钮在位（不真跑 AI，避免 20-40s 等待）
  await expect(page.getByText(bodyText, { exact: true }).first()).toBeVisible({ timeout: 5000 });
  await expect(page.getByRole('button', { name: 'AI 分析诉求' }).first()).toBeVisible({ timeout: 5000 });
  // 详情页删除（modal confirm 危险钮）→ 返回列表 + 记录消失（清理 e2e 数据）
  await page.getByRole('button', { name: '删除诉求' }).click();
  await page.waitForTimeout(800);
  await page.locator('.ant-modal-confirm .ant-btn-dangerous').click();
  await page.waitForTimeout(2500);
  await expect(page.locator('body')).not.toContainText(title, { timeout: 8000 });
  await expect(page.locator('body')).not.toContainText(bodyText, { timeout: 3000 });
});

test('mobile-web 视觉截图：备忘录化详情 390 宽（标题/状态/正文 TEXT/图块/AI 分析卡）', async ({ page }) => {
  // 390 宽（iPhone 视觉冒烟）；演示诉求 intake 10「备忘录冒烟-追讨货款」带 IMAGE+TEXT+已完成 AI 分析，只读不写
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await page.goto(`${BASE}/cases/12/stage/CLIENT_MEETING`);
  await page.waitForTimeout(4000);
  await page.getByText('备忘录冒烟-追讨货款', { exact: true }).first().click();
  await page.waitForTimeout(2500);
  // 详情页打开（备忘录化标题栏）
  await expect(page.getByText('诉求详情', { exact: true }).first()).toBeVisible({ timeout: 5000 });
  // 五项内容在位：标题 / 状态 / 正文 TEXT / AI 卡(含归类 category) / 图块
  await expect(page.getByText('备忘录冒烟-追讨货款', { exact: true }).first()).toBeVisible({ timeout: 5000 });
  await expect(page.getByText('待跟进', { exact: true }).first()).toBeVisible({ timeout: 5000 });
  await expect(
    page.getByText('已有 2024 年 3 月对账单与送货单，对方发过承诺函承诺 6 月底付款但未履行。', { exact: true }).first()
  ).toBeVisible({ timeout: 5000 });
  await expect(page.getByText('AI 分析', { exact: true }).first()).toBeVisible({ timeout: 5000 });
  await expect(page.getByText('买卖合同纠纷', { exact: true }).first()).toBeVisible({ timeout: 5000 });
  await expect(page.locator('.ant-app img[alt*="图片"]').first()).toBeVisible({ timeout: 5000 });
  // 等 blob 图块真实加载（naturalWidth > 0）
  await page
    .waitForFunction(
      () => {
        const imgs = Array.from(document.querySelectorAll('.ant-app img[alt*="图片"]'));
        return imgs.length > 0 && (imgs[0] as HTMLImageElement).complete && (imgs[0] as HTMLImageElement).naturalWidth > 0;
      },
      undefined,
      { timeout: 10000 }
    )
    .catch(() => {});
  // 撑高视口使详情全屏覆盖层整段可见（detail 滚动容器 top + scrollHeight）→ 单帧截图含五项
  const layout = await page.evaluate(() => {
    const del = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === '删除诉求') as HTMLElement | undefined;
    if (!del) return null;
    let n: HTMLElement | null = del;
    while (n) {
      const cs = getComputedStyle(n);
      if (n.scrollHeight > n.clientHeight + 40 && cs.overflowY === 'auto') break;
      n = n.parentElement;
    }
    if (!n) return null;
    return { top: n.getBoundingClientRect().top, sh: n.scrollHeight };
  });
  const needH = layout ? Math.ceil(layout.top + layout.sh + 60) : 1500;
  await page.setViewportSize({ width: 390, height: Math.min(needH, 2400) });
  await page.waitForTimeout(800);
  await page.screenshot({ path: '/tmp/intake-mobile-detail.png' });
  // 冒烟可留作人工复核（图块大图跳转为可选，不在此阻塞）
});
