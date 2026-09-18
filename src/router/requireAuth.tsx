/**
 * 登录守卫 + standalone 路由鉴权（2026-09-18）.
 *
 * 约定：standalone 只表示「不带后台壳」；若额外声明 accessKey，则视为需登录
 * （复用 EditionExtraRoute.accessKey，本批不对其做权限码校验；contract-types 不改）。
 */
import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { EditionExtraRoute } from '@lieshoucloud/contract-types';
import { useAuthStore } from '@lieshoucloud/core-web';

import { getEdition } from '../config/editions';

/** 该 standalone 路由是否需要登录 */
export function isStandaloneGated(
  route: Pick<EditionExtraRoute, 'standalone' | 'accessKey'>,
): boolean {
  return route.standalone === true && !!route.accessKey;
}

/** 仅接受站内绝对路径（防开放重定向） */
export function safeRedirect(raw: string | null | undefined): string | null {
  if (!raw) return null;
  // 仅站内绝对路径：单 / 开头、非 //、无反斜杠（URL 规范化会把 \ 当 /），保留 query/hash
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return null;
  return raw;
}

/** 登录守卫：required=false（游客直达）时放行；未登录跳登录并带 redirect 回跳 */
export function RequireAuth({ children }: { children?: ReactNode }) {
  const edition = getEdition();
  const location = useLocation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const required = edition.login?.required !== false;
  if (required && !isAuthenticated) {
    const to = `/login?redirect=${encodeURIComponent(location.pathname + location.search)}`;
    return <Navigate to={to} replace />;
  }
  return <>{children ?? <Outlet />}</>;
}
