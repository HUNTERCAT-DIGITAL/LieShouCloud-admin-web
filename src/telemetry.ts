/**
 * admin-web 错误上报装配（Sentry）.
 *
 * 端的职责只是"薄壳装配"：把 core-web 的平台无关上报端口
 * （configureErrorReporter / captureError）接到具体 SDK 上。
 * 业务代码只调 captureError，永不直接依赖 Sentry。
 */
import * as Sentry from '@sentry/react';

import { configureErrorReporter, scrubValue } from '@lieshoucloud/core-web';

/** 动态标签提供者（如 tenant / edition）；抛异常时忽略 */
export interface TelemetryOptions {
  getTags?: () => Record<string, string>;
}

let getTags: (() => Record<string, string>) | undefined;

/**
 * beforeSend 脱敏（导出以便单测）。
 * 先合并动态标签，再整体走 scrubValue：敏感键 → [REDACTED]，URL query 与自由文本敏感赋值 → [REDACTED]。
 * 泛型签名避免绑定具体 SDK 版本的事件类型。
 */
export function scrubEvent<T>(event: T): T {
  const merged = mergeTags(event);
  return scrubValue(merged) as T;
}

/** 合并 getTags 提供的标签；provider 抛异常时返回原 event（不得阻断上报） */
function mergeTags<T>(event: T): T {
  if (!getTags) return event;
  try {
    const extra = getTags();
    const tags = { ...(event as { tags?: Record<string, unknown> }).tags, ...extra };
    return { ...event, tags } as T;
  } catch {
    return event;
  }
}

/**
 * 初始化上报。返回是否真正启用。
 * 未配置 DSN（本地开发）→ 返回 false 且不注册端口，业务侧零感知。
 *
 * 注：env 在**调用时**读取而非模块顶层常量 —— 否则 `vi.stubEnv` 无法影响
 * 已被捕获的值（模块导入先于测试体执行）；Vite 构建期仍会静态内联 VITE_SENTRY_*。
 */
export function initTelemetry(options?: TelemetryOptions): boolean {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return false;
  getTags = options?.getTags;

  Sentry.init({
    dsn,
    release: import.meta.env.VITE_SENTRY_RELEASE,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT ?? 'development',
    // 本期只要错误，不要性能与回放
    tracesSampleRate: 0,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    maxBreadcrumbs: 30,
    sendDefaultPii: false,
    beforeSend: (event) => scrubEvent(event) as typeof event,
  });

  configureErrorReporter({
    capture: (error, context) => {
      Sentry.withScope((scope) => {
        if (context?.source) scope.setTag('source', context.source);
        if (context?.route) scope.setTag('route', context.route);
        if (context?.api) scope.setTag('api', context.api);
        if (context?.status) scope.setTag('http_status', String(context.status));
        for (const [key, value] of Object.entries(context?.tags ?? {})) {
          scope.setTag(key, value);
        }
        if (context?.extra) {
          scope.setExtras(scrubValue(context.extra) as Record<string, unknown>);
        }
        if (context?.componentStack) {
          scope.setContext('react', { componentStack: context.componentStack });
        }
        Sentry.captureException(error instanceof Error ? error : new Error(String(error)));
      });
    },
  });

  return true;
}
