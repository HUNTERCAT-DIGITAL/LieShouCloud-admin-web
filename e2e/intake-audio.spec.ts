/**
 * P2 录音转写 mobile e2e（Task6 收尾）：案件 13 客户接洽 → 诉求「录音转写冒烟」（intake 16）演示数据链路。
 *
 * 背景数据（已入库 · 全端共享）：
 *   - 短音频 AUDIO 块 short.mp3（32.5s · DONE · 转写「修正版：您好，我是中元国际公司法务代表，追讨知止堂咨询费 60 万…」）
 *     ——该转写此前已采纳为 TEXT 段（正文流里同文段落仍在，做持久化证据）；
 *   - 长音频 AUDIO 块 long.mp3（577s · DONE · 转写「第一段,关于股权方面的争议,我方认为…」超长全文）。
 *
 * 用例 A 不新建上传（上传走 IntakeRecorder MediaRecorder 录音、无音频 file input，e2e 不虚拟麦克风）：
 * 直接断言既有 DONE 链路 —— AUDIO 卡 DONE → 展开转写全文 → 「采纳为正文段」→ 新 TEXT 段出现且刷新后仍在。
 * 采纳会在 intake 16 追加一条 TEXT 段（正文流无块级删除 → 演示数据保留，重复跑会累积，属可接受污染）。
 *
 * 注意：mobile-web 登录 placeholder = 「用户名 / 手机号」（与 admin-web「账号 / 手机号」不同）→ 提交走 form Enter。
 * 端口走 dev 21311（vite 热载客户包最新 · /api → gateway 9061）。
 */
import { test, expect, type Page } from '@playwright/test';

const BASE = 'http://127.0.0.1:21311';
const INTAKE_TITLE = '录音转写冒烟';
/** long.mp3 转写全文首段标志句（全文以 ASCII 逗号排版；作锚定避免祖先容器被 substring 误命中） */
const FIRST_SEG = /^第一段,关于股权方面的争议,我方认为对方行为已经构成违约/;

test.setTimeout(150_000);

async function login(page: Page) {
  await page.goto(`${BASE}/login`);
  await page.waitForTimeout(1500);
  await page.locator('input[type="text"], input:not([type])').first().fill('admin');
  await page.locator('input[type="password"]').fill('admin123');
  await page.locator('form').first().press('Enter');
  await page.waitForTimeout(4000);
}

/** 案件13 客户接洽 → 点开「录音转写冒烟」诉求详情（全屏单页） */
async function openSmokeDetail(page: Page) {
  await page.goto(`${BASE}/cases/13/stage/CLIENT_MEETING`);
  await expect(page.locator('body')).toContainText(INTAKE_TITLE, { timeout: 20000 });
  await page.getByText(INTAKE_TITLE, { exact: true }).first().click();
  await page.waitForTimeout(2000);
  await expect(page.getByText('诉求详情', { exact: true }).first()).toBeVisible({ timeout: 10000 });
}

/**
 * 定位 long.mp3 AUDIO 卡并展开转写全文。
 * 卡 DOM：文件名 span → 行 div → 名区 div → 头行 div → AUDIO 卡 div（ancestor::div[4]）。
 */
async function expandLongTranscript(page: Page) {
  const name = page.getByText('long.mp3', { exact: true }).first();
  await expect(name).toBeVisible({ timeout: 10000 });
  const card = name.locator('xpath=ancestor::div[4]');
  const expand = card.getByRole('button', { name: '查看转写全文' });
  await expect(expand).toBeVisible({ timeout: 5000 });
  await expand.click();
  await page.waitForTimeout(900);
  return card;
}

test('AUDIO DONE → 展开转写全文 → 采纳为正文段 → 新 TEXT 段刷新持久（演示数据 intake 16）', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await openSmokeDetail(page);

  // —— AUDIO 块卡在位（DONE：已转写 Tag + 文件名 + 播放）——
  await expect(page.getByText('short.mp3', { exact: true }).first()).toBeVisible({ timeout: 10000 });
  await expect(page.getByText('long.mp3', { exact: true }).first()).toBeVisible({ timeout: 5000 });
  await expect(page.getByText('已转写', { exact: true }).first()).toBeVisible({ timeout: 5000 });
  await expect(page.getByRole('button', { name: '播放' }).first()).toBeVisible({ timeout: 5000 });
  // 既有采纳链路证据：短录音转写曾采纳出的 TEXT 段（正文流中同文段）在库可见
  await expect(page.getByText(/修正版：您好，我是中元国际公司法务代表/).first()).toBeVisible({ timeout: 5000 });

  // —— 展开 long.mp3 转写全文（DONE 文本可见）——
  const longCard = await expandLongTranscript(page);
  await expect(page.getByText(FIRST_SEG).first()).toBeVisible({ timeout: 5000 });

  // —— 点「采纳为正文段」→ 新 TEXT 段出现（长全文计数 +1；幂等：历史采纳 TEXT 已存在时 >1）——
  const segBefore = await page.getByText(FIRST_SEG).count(); // 展开面板 1（含历史采纳 TEXT 则 >1）
  const adopt = longCard.getByRole('button', { name: '采纳为正文段' });
  await expect(adopt).toBeVisible({ timeout: 5000 });
  await adopt.click();
  await expect(page.getByText(FIRST_SEG)).toHaveCount(segBefore + 1, { timeout: 20000 });

  // —— 刷新 → 重进详情 → 新 TEXT 段仍在（面板收起后计数回落 = 采纳前 segBefore）——
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  await expect(page.locator('body')).toContainText(INTAKE_TITLE, { timeout: 15000 });
  await page.getByText(INTAKE_TITLE, { exact: true }).first().click();
  await page.waitForTimeout(2000);
  await expect(page.getByText('诉求详情', { exact: true }).first()).toBeVisible({ timeout: 10000 });
  await expect(page.getByText(FIRST_SEG)).toHaveCount(segBefore, { timeout: 10000 });
});

test.skip('录音上传（可选）：编辑器无音频文件选择入口（上传走 MediaRecorder 录音）→ 以既有 DONE 演示数据覆盖链路', async () => {
  // 说明：mobile 编辑器「+添加录音」走 IntakeRecorder（MediaRecorder 实时采集），无 <input type=file accept=audio>；
  // e2e 不虚拟麦克风 → setInputFiles 不可达。上传→转写 DONE→采纳全链路由既有 short/long 演示数据 + 主用例断言兜底。
  // 软删块后端无块级删除 → 诉求级清理也跳过（演示数据保留可接受）。
});

test('视觉截图 390：详情 AUDIO 卡 DONE 展开态 + 编辑态', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await openSmokeDetail(page);
  await expect(page.getByText('已转写', { exact: true }).first()).toBeVisible({ timeout: 10000 });

  // 展开 long.mp3 转写全文（DONE 展开态）
  const longCard = await expandLongTranscript(page);
  await expect(page.getByText(FIRST_SEG).first()).toBeVisible({ timeout: 5000 });
  await expect(longCard.getByRole('button', { name: '采纳为正文段' })).toBeVisible({ timeout: 5000 });

  // 撑高视口使详情滚动容器整段可见（detail 滚动容器 top + scrollHeight）→ 单帧截图含展开态 AUDIO 卡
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
  await page.setViewportSize({ width: 390, height: Math.min(needH, 2600) });
  await page.waitForTimeout(900);
  await page.screenshot({ path: '/tmp/p2-audio-mobile.png' });

  // 编辑态（转写文本可修正 TextArea 展开）再拍一张
  await longCard.getByRole('button', { name: '编辑' }).first().click();
  await page.waitForTimeout(800);
  await expect(page.getByPlaceholder('可修正转写文本').first()).toBeVisible({ timeout: 5000 });
  await page.screenshot({ path: '/tmp/p2-audio-mobile-editor.png' });
  // 只读不保存（页面关闭即丢弃草稿 · 无需点「取消」清理）
});
