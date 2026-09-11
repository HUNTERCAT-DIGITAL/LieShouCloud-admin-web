import { afterEach, describe, expect, it, vi } from 'vitest';

import { captureError, resetErrorReporterForTest } from '@lieshoucloud/core-web';

vi.mock('@sentry/react', () => ({
  init: vi.fn(),
  captureException: vi.fn(),
  withScope: vi.fn((cb: (scope: unknown) => void) =>
    cb({ setTag: vi.fn(), setExtras: vi.fn(), setContext: vi.fn() }),
  ),
}));

import * as Sentry from '@sentry/react';

import { initTelemetry, scrubEvent } from './telemetry';

afterEach(() => {
  resetErrorReporterForTest();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

describe('scrubEvent', () => {
  it('脱敏 request url 与 query 里的敏感参数', () => {
    const event = {
      request: { url: 'https://a.example.com/p?token=abc&q=2' },
      extra: { password: 'p' },
    };
    expect(scrubEvent(event)).toMatchObject({
      request: { url: 'https://a.example.com/p?token=%5BREDACTED%5D&q=2' },
      extra: { password: '[REDACTED]' },
    });
  });
});

describe('initTelemetry', () => {
  it('无 DSN 时不初始化，且 captureError 静默', () => {
    vi.stubEnv('VITE_SENTRY_DSN', '');
    expect(initTelemetry()).toBe(false);
    expect(Sentry.init).not.toHaveBeenCalled();
    expect(() => captureError(new Error('boom'))).not.toThrow();
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  it('有 DSN 时初始化并注册端口；captureError → Sentry.captureException', () => {
    vi.stubEnv('VITE_SENTRY_DSN', 'http://key@100.64.0.22:9020/1');
    vi.stubEnv('VITE_SENTRY_RELEASE', 'admin-web@test');
    vi.stubEnv('VITE_SENTRY_ENVIRONMENT', 'demo');
    expect(initTelemetry()).toBe(true);
    expect(Sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: 'http://key@100.64.0.22:9020/1',
        release: 'admin-web@test',
        environment: 'demo',
        tracesSampleRate: 0,
      }),
    );
    const err = new Error('boom');
    captureError(err, { source: 'boundary', route: '/devices', status: 500 });
    expect(Sentry.captureException).toHaveBeenCalledWith(err);
  });

  it('非 Error 值包装成 Error 后上报', () => {
    vi.stubEnv('VITE_SENTRY_DSN', 'http://key@100.64.0.22:9020/1');
    initTelemetry();
    captureError('plain string');
    const arg = (Sentry.captureException as unknown as { mock: { calls: unknown[][] } }).mock
      .calls[0][0] as Error;
    expect(arg).toBeInstanceOf(Error);
    expect(arg.message).toBe('plain string');
  });

  it('getTags 提供的标签经 beforeSend 合并进 event.tags', () => {
    vi.stubEnv('VITE_SENTRY_DSN', 'http://key@100.64.0.22:9020/1');
    initTelemetry({ getTags: () => ({ tenant: 'default', edition: 'dwjk' }) });
    const initArg = (Sentry.init as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][0] as {
      beforeSend: (e: unknown) => { tags?: Record<string, string> };
    };
    const out = initArg.beforeSend({ tags: { source: 'window' } });
    expect(out.tags).toEqual({ source: 'window', tenant: 'default', edition: 'dwjk' });
  });

  it('getTags 自身抛异常不影响上报', () => {
    vi.stubEnv('VITE_SENTRY_DSN', 'http://key@100.64.0.22:9020/1');
    initTelemetry({
      getTags: () => {
        throw new Error('store not ready');
      },
    });
    const initArg = (Sentry.init as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][0] as {
      beforeSend: (e: unknown) => { tags?: Record<string, string> };
    };
    expect(() => initArg.beforeSend({ tags: { source: 'window' } })).not.toThrow();
  });
});
