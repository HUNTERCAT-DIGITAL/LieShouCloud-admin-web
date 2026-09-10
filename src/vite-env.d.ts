/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Sentry DSN（未配置 = 不初始化上报，本地开发默认不报） */
  readonly VITE_SENTRY_DSN?: string;
  /** release 标识，形如 admin-web@v0.6.0 或 admin-web@a1b2c3d */
  readonly VITE_SENTRY_RELEASE?: string;
  /** 环境标记：production / demo / development */
  readonly VITE_SENTRY_ENVIRONMENT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
