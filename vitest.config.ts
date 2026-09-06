/**
 * vitest 配置：复用 vite.config.ts 的全部 alias（含 @lieshoucloud/<client> 客户包兜底），
 * 使 editions 装配类单测（smoke）在客户仓环境可解析（此前缺该层导致 smoke 无法收集用例）。
 */
import { defineConfig } from "vitest/config";
import viteConfig from "./vite.config";

export default defineConfig({
  ...viteConfig,
  test: {
    environment: "node",
    include: ["src/**/__tests__/**/*.test.ts"],
  },
});
