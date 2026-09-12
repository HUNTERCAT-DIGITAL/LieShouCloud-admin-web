/**
 * 表格列宽/换行布局回归（2026-09-12 · dwjk spec §5.3）.
 *
 * 复现「规则·动作列被压成 20px」类缺陷：带 scroll.x 的表格中，无 width 列会被
 * auto 布局压到最小宽度。断言口径：
 *   ① 每个表头列宽 ≥ 40px（无压没）；
 *   ② 目标列列宽 = 定标值；
 *   ③ 目标列首行单元格 scrollWidth ≤ clientWidth + 1（未横向裁切 → 已换行完整显示）。
 * 后端 API 全部 page.route mock（不依赖真实后端）。
 * 运行：VITE_EDITION=dwjk npx playwright test e2e/table-column-width.spec.ts
 */
import { expect, test, type Page } from '@playwright/test';

// vite dev 冷启动时首次加载某些页面 chunk 可能超过 30s（实测 2 核机器上 /iot/products 冷启 30.1s）——
// 放宽本套件超时；断言的宽度/裁切口径不变。
test.describe.configure({ timeout: 90_000 });

const LONG_TEXT = '通知（含短信）：GJXA 线缆节点温度超过阈值，请立即检查设备运行状态';

async function mockApi(page: Page): Promise<void> {
  // 兜底路由必须最先注册：Playwright 按「后注册优先」匹配，先注册兜底、后注册具体接口，具体接口才会胜出
  // 兜底：未显式 mock 的 /api 请求不阻塞页面
  await page.route('**/api/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: route.request().method() === 'GET' ? '[]' : '{}',
    }),
  );

  await page.route('**/api/auth/login', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        accessToken: 'e2e-token',
        refreshToken: 'e2e-refresh',
        userId: 1,
        username: 'admin',
        tenantCode: 'default',
        tenantName: '默认租户',
        availableTenants: [],
      }),
    }),
  );

  await page.route('**/api/auth/me', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        userId: 1,
        tenantId: 1,
        tenantCode: 'default',
        tenantName: '默认租户',
        username: 'admin',
        roles: ['PLATFORM_ADMIN'],
      }),
    }),
  );

  await page.route('**/api/iot/rules*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          id: 1,
          tenantId: 1,
          name: '节点温度过高告警',
          enabled: true,
          severity: 'CRITICAL',
          triggerType: 'PROPERTY',
          productId: 1,
          deviceIds: [],
          propertyKey: 'node*_temperature',
          triggerThreshold: 1,
          operator: 'GT',
          threshold: '70',
          windowSec: 0,
          notifyPhones: null,
          smsEnabled: true,
          notifyUserIds: null,
          actionsJson: JSON.stringify([{ type: 'NOTIFY', message: LONG_TEXT }]),
          createdAt: '2026-09-12T00:00:00Z',
        },
      ]),
    }),
  );

  await page.route('**/api/iot/alerts*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          id: 1,
          tenantId: 1,
          deviceId: 1,
          ruleId: 1,
          ruleName: '节点温度过高告警',
          severity: 'CRITICAL',
          triggerType: 'PROPERTY',
          propertyKey: 'node1_temperature',
          actualValue: '78',
          threshold: '70',
          message: LONG_TEXT,
          status: 'PENDING',
          createdAt: '2026-09-12T00:00:00Z',
        },
      ]),
    }),
  );

  await page.route('**/api/iot/products*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          id: 1,
          tenantId: 1,
          name: 'GJXA 线缆温度监测终端',
          code: 'GJXA-CABLE-1',
          protocolType: 'GJXA_RTU',
          enabled: true,
          description: '电网监控项目私有协议（登录/心跳/线缆温度/局放遥测）',
          createdAt: '2026-09-12T00:00:00Z',
        },
      ]),
    }),
  );

  // 评审建议补充：通知管理页（内容列 240px，验证去 ellipsis 后换行完整显示）
  await page.route('**/api/iot/notifications/admin*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          id: 1,
          userId: 1,
          userName: 'admin',
          type: 'ALERT',
          title: '节点温度过高告警',
          content: LONG_TEXT,
          read: false,
          createdAt: '2026-09-12T00:00:00Z',
        },
      ]),
    }),
  );
}

async function login(page: Page): Promise<void> {
  await page.goto('/login');
  await page.fill('input[placeholder="用户名 / 手机号"]', 'admin');
  await page.fill('input[placeholder="密码"]', 'admin123');
  await page.click('button:has-text("登 录")');
  await expect(page).not.toHaveURL(/\/login/);
}

/** 断言：无列被压没 + 目标列宽度 = 定标值 + 目标列内容未被横向裁切 */
async function assertTableColumn(page: Page, title: string, expectedWidth: number): Promise<void> {
  await page.waitForSelector('.ant-table-thead th');
  const ths = page.locator('.ant-table-thead th');
  const titles = (await ths.allInnerTexts()).map((t) => t.trim());
  const idx = titles.indexOf(title);
  expect(idx, `未找到列「${title}」，实际列：${titles.join(' / ')}`).toBeGreaterThanOrEqual(0);

  const widths = await ths.evaluateAll((els) =>
    els.map((el) => Math.round(el.getBoundingClientRect().width)),
  );
  widths.forEach((w, i) => {
    expect(w, `列「${titles[i]}」被压没（${w}px）`).toBeGreaterThanOrEqual(40);
  });
  expect(widths[idx], `列「${title}」宽度`).toBe(expectedWidth);

  // 必须有真实数据行，否则下面的裁切断言会「空过」（antd 空态的 placeholder 行不算数据行）
  await expect(
    page.locator('.ant-table-tbody tr.ant-table-row').first(),
    `列「${title}」所在表格无数据行（mock 未生效或页面报错）`,
  ).toBeVisible();

  const probe = await page.evaluate((index) => {
    const row = document.querySelector('.ant-table-tbody tr.ant-table-row');
    const td = row?.querySelectorAll('td')[index];
    return { found: !!td, clipped: td ? td.scrollWidth > td.clientWidth + 1 : null };
  }, idx);
  expect(probe.found, `未定位到列「${title}」的数据单元格`).toBe(true);
  expect(probe.clipped, `列「${title}」内容被横向裁切（应换行完整显示）`).toBe(false);
}

test.use({ viewport: { width: 1366, height: 768 } });

test('规则列表：动作列 260px 且不折叠/不裁切', async ({ page }) => {
  await mockApi(page);
  await login(page);
  await page.goto('/iot/rules');
  await assertTableColumn(page, '动作', 260);
});

test('告警列表：消息列 200px 且不折叠/不裁切', async ({ page }) => {
  await mockApi(page);
  await login(page);
  await page.goto('/iot/alerts');
  await assertTableColumn(page, '消息', 200);
});

test('产品列表：描述列 260px 且不折叠/不裁切', async ({ page }) => {
  await mockApi(page);
  await login(page);
  await page.goto('/iot/products');
  await assertTableColumn(page, '描述', 260);
});

test('通知管理：内容列 240px 且不折叠/不裁切', async ({ page }) => {
  await mockApi(page);
  await login(page);
  await page.goto('/settings?tab=notifications');
  await assertTableColumn(page, '内容', 240);
});
