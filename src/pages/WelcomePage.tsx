/**
 * 管理后台 · 欢迎页（公开 · 未登录首个页面 2026-08-31）.
 *
 * 访问流程：欢迎页 → /portal 门户页 → /login 登录页；退出登录回门户页。
 * 已登录访问自动直达工作台（edition.homePath ?? /home）。
 */
import { Navigate, useNavigate } from 'react-router-dom';

import { useAuthStore } from '@lieshoucloud/core-web';

import { getEdition } from '../config/editions';

export default function WelcomePage() {
  const edition = getEdition();
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const homePath = edition.homePath ?? '/home';
  // hero 背景：客户注入 edition.heroImage → 端内 /hero.jpg 兜底
  // （兑底图入库，保证端仓**独立使用**时首屏也不会是空白灰）
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const heroImage = edition.heroImage
    ? `${base}/${edition.heroImage.replace(/^\//, '')}`
    : `${base}/hero.jpg`;

  // 已登录 → 直达工作台
  if (isAuthenticated) return <Navigate to={homePath} replace />;

  return (
    <div className="welcome-page">
      {/* 三层：背景图(z0) → 渐变蒙版(z1) → 文案(z2)。蒙版让白字在任意客户照片上都可读 */}
      <img
        className="welcome-bg"
        src={heroImage}
        alt=""
        aria-hidden="true"
        fetchPriority="high"
        decoding="async"
      />
      <div className="welcome-scrim" aria-hidden="true" />
      <div className="welcome-inner">
        {edition.logo && (
          <img
            className="welcome-logo"
            src={`${base}/${edition.logo.replace(/^\//, '')}`}
            alt={edition.brandName}
          />
        )}
        <h1 className="welcome-brand">{edition.brandName}</h1>
        {edition.slogan && <p className="welcome-slogan">{edition.slogan}</p>}
        <div className="welcome-actions">
          <button type="button" className="portal-cta" onClick={() => navigate('/portal')}>
            进入门户
          </button>
        </div>
        <p className="welcome-tip">统一认证 · 数据按租户隔离 · 猎手云 LieShouCloud</p>
      </div>
    </div>
  );
}
