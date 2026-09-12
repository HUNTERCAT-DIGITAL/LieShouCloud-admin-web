import { beforeEach, describe, expect, it } from 'vitest';

import { ApiError, AuthError } from '@lieshoucloud/contract-api';
import { setLocale } from '@lieshoucloud/i18n';

import { loginErrorMessage } from '../loginErrorMessage';

describe('loginErrorMessage · code 优先', () => {
  beforeEach(() => setLocale('zh-CN'));

  it('INVALID_CREDENTIALS → 账号或密码错误（忽略英文 message）', () => {
    expect(
      loginErrorMessage(new AuthError('INVALID_CREDENTIALS', 'Invalid username, phone or password', 401)),
    ).toBe('账号或密码错误');
  });

  it('CODE_NOT_FOUND → 验证码不存在或已失效（忽略英文码 message）', () => {
    expect(loginErrorMessage(new AuthError('CODE_NOT_FOUND', 'CODE_NOT_FOUND', 400))).toBe(
      '验证码不存在或已失效',
    );
  });

  it('error 字段是通用包装码时，从 message 里识别真码（后端 handleBad 语义）', () => {
    expect(loginErrorMessage(new AuthError('INVALID_CREDENTIALS', 'CODE_NOT_FOUND', 401))).toBe(
      '验证码不存在或已失效',
    );
    expect(loginErrorMessage(new AuthError('INVALID_CREDENTIALS', 'ACCOUNT_DISABLED', 401))).toBe(
      '账号已被禁用',
    );
  });

  it('英文文案里没有错误码 token → 回退到 error 码', () => {
    expect(
      loginErrorMessage(new AuthError('INVALID_CREDENTIALS', 'Invalid username, phone or password', 401)),
    ).toBe('账号或密码错误');
  });

  it('SEND_TOO_FREQUENT → 忽略「上游业务错误：」前缀', () => {
    expect(
      loginErrorMessage(new ApiError('SEND_TOO_FREQUENT', '上游业务错误：SEND_TOO_FREQUENT', 400)),
    ).toBe('发送过于频繁，请稍后再试');
  });

  it('「上游业务错误：<码>」包装也能识别（error 字段与真码不一致）', () => {
    expect(
      loginErrorMessage(new ApiError('INVALID_CREDENTIALS', '上游业务错误：SEND_TOO_FREQUENT', 400)),
    ).toBe('发送过于频繁，请稍后再试');
  });

  it('RATE_LIMITED → 请求过于频繁', () => {
    expect(loginErrorMessage(new AuthError('RATE_LIMITED', '请求过于频繁，请稍后再试', 429))).toBe(
      '请求过于频繁，请稍后再试',
    );
  });

  it('账号状态类 code 各归其位', () => {
    expect(loginErrorMessage(new AuthError('USER_NOT_FOUND', 'x', 404))).toBe('账号或手机号不存在');
    expect(loginErrorMessage(new AuthError('ACCOUNT_DISABLED', 'x', 401))).toBe('账号已被禁用');
    expect(loginErrorMessage(new AuthError('ACCOUNT_LOCKED', 'x', 401))).toBe('账号已被锁定');
  });

  it('界面语言切英文 → 提示跟随英文', () => {
    setLocale('en-US');
    expect(loginErrorMessage(new AuthError('INVALID_CREDENTIALS', 'x', 401))).toBe(
      'Invalid account or password',
    );
    setLocale('zh-CN');
  });
});

describe('loginErrorMessage · 回退链', () => {
  beforeEach(() => setLocale('zh-CN'));

  it('未命中 code 且 message 非空 → message', () => {
    expect(loginErrorMessage(new AuthError('UNKNOWN_CODE', '后端自定义说明', 400))).toBe(
      '后端自定义说明',
    );
  });

  it('未命中 code 且 message 为空 → code 本身', () => {
    expect(loginErrorMessage(new AuthError('SOME_UNKNOWN', '', 400))).toBe('SOME_UNKNOWN');
  });

  it('HTTP_xxx 兜底码 → 中文化状态文案', () => {
    expect(loginErrorMessage(new ApiError('HTTP_502', '', 502))).toBe('请求失败（HTTP 502）');
  });

  it('非 ApiError/AuthError → String(e)', () => {
    expect(loginErrorMessage('boom')).toBe('boom');
    expect(loginErrorMessage(new Error('plain'))).toBe('plain');
  });
});
