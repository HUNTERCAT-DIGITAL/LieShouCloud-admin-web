// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  configureErrorReporter,
  resetErrorReporterForTest,
} from '@lieshoucloud/core-web';

import AppErrorBoundary from './AppErrorBoundary';

afterEach(() => {
  resetErrorReporterForTest();
  vi.restoreAllMocks();
});

function Bomb(): never {
  throw new Error('boom');
}

describe('AppErrorBoundary', () => {
  it('渲染崩溃 → 调 captureError(source=boundary) 并展示兜底页', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const capture = vi.fn();
    configureErrorReporter({ capture });
    render(
      <AppErrorBoundary>
        <Bomb />
      </AppErrorBoundary>,
    );
    expect(screen.getByText('页面加载失败')).toBeInTheDocument();
    expect(capture).toHaveBeenCalledTimes(1);
    const [err, ctx] = capture.mock.calls[0] as [Error, { source?: string; componentStack?: string }];
    expect(err.message).toBe('boom');
    expect(ctx.source).toBe('boundary');
    expect(typeof ctx.componentStack).toBe('string');
  });

  it('chunk 404 错误展示「系统已更新」文案，同样上报', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const capture = vi.fn();
    configureErrorReporter({ capture });
    function ChunkBomb(): never {
      throw new Error('Failed to fetch dynamically imported module: /assets/x.js');
    }
    render(
      <AppErrorBoundary>
        <ChunkBomb />
      </AppErrorBoundary>,
    );
    expect(screen.getByText('系统已更新，请刷新页面')).toBeInTheDocument();
    expect(capture).toHaveBeenCalledTimes(1);
  });
});
