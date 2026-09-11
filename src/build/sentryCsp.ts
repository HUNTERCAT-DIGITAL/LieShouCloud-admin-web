/**
 * 构建期把 Sentry 的 ingest origin 追加进 index.html 的 CSP `connect-src`。
 *
 * 背景（2026-09-11 实测）：index.html 的 meta CSP 只放行 `'self'`，而 Sentry 是
 * 跨域上报 —— 不追加会让 @sentry/react 的 envelope 请求被浏览器直接拒绝
 * （Console：`Connecting to 'https://…/api/2/envelope/…' violates … Content Security Policy`），
 * 结果是前端异常一条都到不了 Sentry（SDK 已初始化、DSN 也正确，但被 CSP 拦死）。
 *
 * origin 从构建期 `VITE_SENTRY_DSN` 推导，好处：
 *   - 与 DSN 同源，换 Sentry 实例（自建 / 云 / 隧道）无需改 CSP 文件；
 *   - 未配 DSN 的环境（本地 dev、未接入的版别）原样返回 → 行为零变化；
 *   - 不给 CSP 加通配（仍是精确 origin，符合 SECURITY.md §6「按需严格」）。
 */

/** 从 DSN 取 origin（`https://key@host/pid` → `https://host`）；空/非法返回 `''`。 */
export function sentryOriginFromDsn(dsn?: string | null): string {
  if (!dsn) return '';
  try {
    return new URL(dsn).origin;
  } catch {
    return '';
  }
}

/**
 * 把 `origin` 追加到 HTML 里 CSP 的 `connect-src` 指令。
 * 找不到 `connect-src`、`origin` 为空、或已包含该 origin（幂等）时原样返回。
 */
export function appendConnectSrc(html: string, origin: string): string {
  if (!origin) return html;
  const re = /connect-src[^;"]*/;
  const matched = html.match(re);
  if (!matched) return html;
  if (matched[0].split(/\s+/).includes(origin)) return html;
  return html.replace(re, `${matched[0]} ${origin}`);
}
