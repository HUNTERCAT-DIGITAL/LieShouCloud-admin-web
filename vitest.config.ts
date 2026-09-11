/**
 * vitest 配置：复用 vite.config.ts 的全部 alias（含 @lieshoucloud/<client> 客户包兜底），
 * 使 editions 装配类单测（smoke）在客户仓环境可解析（此前缺该层导致 smoke 无法收集用例）。
 *
 * 说明（2026-09-10）：错误上报接入需要 React 组件级单测（AppErrorBoundary），
 * 故 include 由仅收集 __tests__ 目录放宽到收集 src 下全部 .test.ts / .test.tsx，
 * 并引入 jest-dom 断言；全局环境仍为 node，需要 jsdom 的文件在文件顶部用
 * `// @vitest-environment jsdom` 声明（避免影响既有纯逻辑用例）。
 */
import { defineConfig } from "vitest/config";
import viteConfig from "./vite.config";

export default defineConfig({
  ...viteConfig,
  test: {
    globals: true,
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    setupFiles: ["./src/test/setup.ts"],
  },
});
