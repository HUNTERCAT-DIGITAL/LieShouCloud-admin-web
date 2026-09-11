import { describe, expect, it } from 'vitest';

import { appendConnectSrc, sentryOriginFromDsn } from './sentryCsp';

const HTML = `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self' http://localhost:9000; object-src 'none';" />`;

describe('sentryOriginFromDsn', () => {
  it('从 DSN 取 origin', () => {
    expect(sentryOriginFromDsn('https://abc123@o1.ingest.sentry.io/2')).toBe(
      'https://o1.ingest.sentry.io',
    );
    expect(sentryOriginFromDsn('http://61fa9@100.64.0.22:9020/2')).toBe('http://100.64.0.22:9020');
  });

  it('空/非法 DSN → 空串（调用方据此跳过注入）', () => {
    expect(sentryOriginFromDsn(undefined)).toBe('');
    expect(sentryOriginFromDsn(null)).toBe('');
    expect(sentryOriginFromDsn('')).toBe('');
    expect(sentryOriginFromDsn('not-a-url')).toBe('');
  });
});

describe('appendConnectSrc', () => {
  it('把 origin 追加进 connect-src，不动其它指令与分隔符', () => {
    const out = appendConnectSrc(HTML, 'https://sentry.ts.huntercat.cn');
    expect(out).toContain(
      "connect-src 'self' http://localhost:9000 https://sentry.ts.huntercat.cn;",
    );
    expect(out).toContain("default-src 'self';");
    expect(out).toContain("object-src 'none';");
  });

  it('origin 为空 → 原样返回（未配 DSN 零变化）', () => {
    expect(appendConnectSrc(HTML, '')).toBe(HTML);
  });

  it('幂等：已包含该 origin 时不重复追加', () => {
    const once = appendConnectSrc(HTML, 'https://sentry.ts.huntercat.cn');
    expect(appendConnectSrc(once, 'https://sentry.ts.huntercat.cn')).toBe(once);
  });

  it('无 connect-src 指令时原样返回', () => {
    expect(appendConnectSrc("<meta content=\"default-src 'self';\" />", 'https://s.example')).toBe(
      "<meta content=\"default-src 'self';\" />",
    );
  });
});
