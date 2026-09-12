/**
 * 登录链路错误 → 用户文案（code 优先 · 2026-09-12）.
 *
 * 为什么 code 优先：后端多处把错误码当 message 返回（如 CODE_NOT_FOUND、
 * "上游业务错误：SEND_TOO_FREQUENT"）或跟随浏览器 Accept-Language；登录页直接展示
 * message 会导致"中英混杂"。此处按 `err.code` 取应用 i18n 文案，语言随界面。
 * 未命中映射表 → 回退 getErrorMessage(e)（message → HTTP 状态 → code）。
 *
 * 注：共享层 getErrorMessage() 的 "message 优先" 语义保持不变（其他页面依赖）。
 */
import { ApiError, AuthError, getErrorMessage } from '@lieshoucloud/contract-api';
import { t, type TranslationKey } from '@lieshoucloud/i18n';

const LOGIN_CODE_TO_I18N_KEY: Record<string, TranslationKey> = {
  INVALID_CREDENTIALS: 'error.auth.bad_credentials',
  BAD_CREDENTIALS: 'error.auth.bad_credentials',
  USER_NOT_FOUND: 'error.auth.user_not_found',
  ACCOUNT_DISABLED: 'error.auth.account_disabled',
  ACCOUNT_LOCKED: 'error.auth.account_locked',
  CODE_NOT_FOUND: 'error.auth.code_not_found',
  CODE_MISMATCH: 'error.auth.code_mismatch',
  INVALID_CODE: 'error.auth.code_mismatch',
  CODE_EXPIRED: 'error.auth.code_expired',
  SEND_TOO_FREQUENT: 'error.auth.send_too_frequent',
  RATE_LIMITED: 'error.auth.too_many_requests',
  UNAUTHORIZED: 'error.common.unauthorized',
  MISSING_BEARER_TOKEN: 'error.common.unauthorized',
  INVALID_TOKEN: 'error.common.unauthorized',
  BAD_REQUEST: 'error.common.bad_request',
  VALIDATION_FAILED: 'error.common.validation_failed',
  FORBIDDEN: 'error.common.forbidden',
  SERVICE_UNAVAILABLE: 'error.common.service_unavailable',
  TIMEOUT: 'error.common.timeout',
  NETWORK_ERROR: 'error.common.network',
};

/** 登录页错误 → 规范文案（code 命中 i18n；未命中回退通用解析） */
export function loginErrorMessage(e: unknown): string {
  if (e instanceof ApiError || e instanceof AuthError) {
    const key = LOGIN_CODE_TO_I18N_KEY[resolveAuthCode(e)];
    if (key) return t(key);
  }
  return getErrorMessage(e);
}

/**
 * 后端认证接口的 `error` 字段恒为通用包装码（如 INVALID_CREDENTIALS），
 * 真正原因往往只出现在 `message`（裸码 `CODE_NOT_FOUND`、或 `上游业务错误：<码>`）。
 * 故先从 message 中识别“已知错误码 token”，识别不到再退到 `error` 字段。
 */
function resolveAuthCode(e: ApiError | AuthError): string {
  const tokens = e.message ? e.message.match(/\b[A-Z][A-Z0-9_]{3,}\b/g) : null;
  const known = tokens?.find((code) => code in LOGIN_CODE_TO_I18N_KEY);
  return known ?? e.code;
}
