// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

const hoisted = vi.hoisted(() => ({
  auth: { isAuthenticated: false },
  edition: { login: { required: true } as { required?: boolean }, homePath: '/home' },
}));
vi.mock('@lieshoucloud/core-web', () => ({
  useAuthStore: (sel: (s: typeof hoisted.auth) => unknown) => sel(hoisted.auth),
}));
vi.mock('../config/editions', () => ({ getEdition: () => hoisted.edition }));

import { RequireAuth, isStandaloneGated, safeRedirect } from './requireAuth';

function Probe() {
  return <div>secret</div>;
}
function LoginProbe() {
  const loc = useLocation();
  return <div>{`login page:${loc.pathname}${loc.search}`}</div>;
}

afterEach(() => {
  hoisted.auth.isAuthenticated = false;
  hoisted.edition.login = { required: true };
});

describe('standalone 鉴权与回跳', () => {
  it('isStandaloneGated：仅 standalone + accessKey 需登录', () => {
    expect(isStandaloneGated({ standalone: true, accessKey: 'iot:device:activate' })).toBe(true);
    expect(isStandaloneGated({ standalone: true })).toBe(false);
    expect(isStandaloneGated({ accessKey: 'x' })).toBe(false);
  });

  it('safeRedirect：只放行站内绝对路径（防开放重定向）', () => {
    expect(safeRedirect('/device-activate?token=a')).toBe('/device-activate?token=a');
    expect(safeRedirect('//evil.com')).toBeNull();
    expect(safeRedirect('/\\evil.com')).toBeNull();
    expect(safeRedirect('https://evil.com')).toBeNull();
    expect(safeRedirect(null)).toBeNull();
  });

  it('未登录访问受保护路由 → 跳 /login 并带 redirect（保留 token）', () => {
    hoisted.auth.isAuthenticated = false;
    render(
      <MemoryRouter initialEntries={['/device-activate?token=t1']}>
        <Routes>
          <Route path="/device-activate" element={<RequireAuth><Probe /></RequireAuth>} />
          <Route path="/login" element={<LoginProbe />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(
      screen.getByText('login page:/login?redirect=%2Fdevice-activate%3Ftoken%3Dt1'),
    ).toBeTruthy();
    expect(screen.queryByText('secret')).toBeNull();
  });

  it('已登录放行', () => {
    hoisted.auth.isAuthenticated = true;
    render(
      <MemoryRouter initialEntries={['/device-activate']}>
        <Routes>
          <Route path="/device-activate" element={<RequireAuth><Probe /></RequireAuth>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('secret')).toBeTruthy();
  });

  it('login.required=false（游客版别）即使带 accessKey 也放行', () => {
    hoisted.edition.login = { required: false };
    hoisted.auth.isAuthenticated = false;
    render(
      <MemoryRouter initialEntries={['/device-activate']}>
        <Routes>
          <Route path="/device-activate" element={<RequireAuth><Probe /></RequireAuth>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('secret')).toBeTruthy();
  });
});
