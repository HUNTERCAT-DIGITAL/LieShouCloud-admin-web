/**
 * 冒烟测试：验证测试链路 + editions 装配 + 版本常量解析
 */
import { describe, expect, it } from 'vitest';

import { getEdition } from '../editions';
import { APP_VERSION } from '../version';

describe('冒烟', () => {
  it('版本常量可解析', () => {
    expect(APP_VERSION).toBe('0.0.1');
  });

  it('getEdition 返回当前版别配置（独立仓 generic · 客户仓取 VITE_EDITION）', () => {
    const e = getEdition();
    const envId = import.meta.env.VITE_EDITION?.trim() ?? 'generic';
    expect(e.id).toBe(envId);
    // brandName 可能被客户 extra.ts 叠加（客户仓环境），只锁「非空」不锁具体值
    expect(typeof e.brandName).toBe('string');
    expect(e.brandName.length).toBeGreaterThan(0);
    // login.required 客户仓可缺省（undefined=默认需登录）；仅锁「未被显式禁用」
    expect(e.login?.required !== false).toBe(true);
  });
});
