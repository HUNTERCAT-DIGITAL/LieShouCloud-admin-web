// @vitest-environment jsdom
import { render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const hoisted = vi.hoisted(() => ({
  requestMock: vi.fn(),
  edition: { notifications: { source: 'iot' as 'iot' | 'legal' } as { source?: 'iot' | 'legal' } },
}));

vi.mock('@lieshoucloud/contract-api', () => ({
  request: (arg: unknown) => hoisted.requestMock(arg),
}));
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('../config/editions', () => ({ getEdition: () => hoisted.edition }));

import NotificationBell from './NotificationBell';

function paths(): string[] {
  return hoisted.requestMock.mock.calls.map((c) => (c[0] as { path: string }).path);
}

afterEach(() => {
  hoisted.requestMock.mockReset();
  hoisted.edition.notifications = { source: 'iot' };
});

describe('NotificationBell 数据源（版别声明 · 不再跨产品探测）', () => {
  it("source='iot' → 只请求 iot，不探 legal（回归电网环境 503 探测）", async () => {
    hoisted.requestMock.mockResolvedValue({ count: 0 });
    render(<NotificationBell />);
    await waitFor(() => expect(hoisted.requestMock).toHaveBeenCalled());
    expect(paths()).toContain('/api/iot/notifications/unread-count');
    expect(paths().some((p) => p.startsWith('/api/legal'))).toBe(false);
  });

  it("source='legal' → 只请求 legal", async () => {
    hoisted.edition.notifications = { source: 'legal' };
    hoisted.requestMock.mockResolvedValue({ count: 0 });
    render(<NotificationBell />);
    await waitFor(() => expect(hoisted.requestMock).toHaveBeenCalled());
    expect(paths().some((p) => p.startsWith('/api/legal'))).toBe(true);
    expect(paths()).not.toContain('/api/iot/notifications/unread-count');
  });

  it('未声明 source → 保留旧行为（先探 legal，失败回退 iot）', async () => {
    hoisted.edition.notifications = {};
    hoisted.requestMock.mockRejectedValueOnce(new Error('no legal')).mockResolvedValue({ count: 0 });
    render(<NotificationBell />);
    await waitFor(() => expect(paths()).toContain('/api/iot/notifications/unread-count'));
    expect(paths()[0]).toBe('/api/legal/notifications/mine/unread-count');
  });
});
