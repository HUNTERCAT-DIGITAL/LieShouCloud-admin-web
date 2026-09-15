# lieshou-cloud-admin-web · 猎手云 B 端管理后台(开源)

> 猎手云(开源)的 B 端管理后台:登录 / RBAC / 租户 / 审批流 / 客户 CRM / 财务 / 进销存等通用业务工作台。
> 行业版页面与客户定制通过 **Edition 配置 + 客户仓注入**(`extraRoutes`)装配,不在本仓内。

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61dafb" alt="React 19"/>
  <img src="https://img.shields.io/badge/Vite-6-646cff" alt="Vite 6"/>
  <img src="https://img.shields.io/badge/Antd-5.22-1677ff" alt="Antd 5.22"/>
  <img src="https://img.shields.io/badge/License-Apache--2.0-brightgreen" alt="Apache-2.0"/>
</p>

## 技术栈

- Vite 6 + React 19 + TypeScript(strict)+ antd 5.22 + ProComponents 2.8
- 共享层 `@lieshoucloud/{contract-api,contract-types,ui,core-web}` 经 `open/` submodule 挂载 [lieshou-cloud-web](https://gitlab.ts.huntercat.cn/huntercat-digital/lieshou-cloud-web)；`@lieshoucloud/contract-config` 已改走内网 Nexus 版本依赖（`^0.2.0`，见 `.npmrc`）

## 功能

- 登录 / 租户自助开通 / 版别识别(`VITE_EDITION` → 域名推断 → generic)
- 用户 / 角色 / 租户 / 审计 / 审批流 / 菜单权限(RBAC)
- 客户 CRM / 线索 / 联系人 / 合同 / 会员 / 进销存 / 财务 / 质检等通用业务模块
- 数据看板(BI 雏形)+ 通用工作台门户(`GenericPortal`)
- 客户 Edition 注入槽位(`getExtraEdition().extraRoutes` + `import.meta.glob('./*.extra.ts')`)

## 快速开始

```bash
git clone ssh://git@gitlab.ts.huntercat.cn:2222/huntercat-digital/lieshou-app-admin-web.git
git submodule update --init --recursive   # 拉 open/(lieshou-cloud-web 共享包)
pnpm install
pnpm dev                                  # Vite,默认 5173
```

配套后端:[lieshou-cloud](https://gitlab.ts.huntercat.cn/huntercat-digital/lieshou-cloud)(开源底座,gateway/auth/user/admin/approval)。

## 脚本

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 开发服务器 |
| `pnpm typecheck` | tsc -b |
| `pnpm lint` | ESLint(flat config) |
| `pnpm test` | Vitest(注:`test` 为 watch 模式,CI 用 `npx vitest run`) |
| `pnpm build` | tsc -b && vite build |

## 客户/行业装配(2026-09 客户聚合仓模式)

本仓只含**通用部分**;行业能力(legal/iot/edu 页面)与客户定制(品牌/裁剪/专属路由)由**客户仓**注入:

- 客户 Edition 配置在客户仓 `config/editions/<client>.ts`(本仓仅 `generic` + `layer` 预设)
- 客户仓经 `deploy/prepare.mjs` 生成 `editions/<client>.extra.ts`(extraRoutes)→ 本仓 `import.meta.glob` 装配
- 渲染层 `EditionGuard` / `filterRoutes` 按 `edition.hiddenMenus` 裁剪
- **客户专属页面**（操作手册、功能进度等）与**静态资产**（手册 PDF、截图、客户 logo）全部在客户仓：页面落客户包 `src/industry/pages/*`，资产由 `deploy/prepare.mjs` 构建前拷入本仓 `public/`（已 gitignore）；本仓 `public/` 只留通用资源
- 品牌主色统一走 `edition.primaryColor` → antd token + CSS 变量 `--ls-primary`，本仓不写死任何客户色值

### 上游洁净纪律（客户内容禁入）

本仓是**上游通用端**，以下三类一律不得入库（含注释、测试、资产文件名）：

1. 客户身份串（客户名/品牌名/客户域名/客户命名文件）
2. 客户端专有代码（客户业务页面、客户 e2e 用例）
3. 客户业务定制数据（客户手册/功能清单/种子数据）

校验：`node huntercat-ci/guard/guard-client-content.mjs --tree HEAD --repo .`（退出码 0 = 干净）。CI 接入见分支 `ci/client-content-guard`（`include: huntercat-ci guard/guard.yml`，待存量清理完成后合并）。

## 共享层升级流程

共享层（`open/` 下 submodule：contract-api / contract-types / ui / core-web）由独立仓维护；`@lieshoucloud/contract-config` 不走 submodule，作为 Nexus 版本依赖（`^0.2.0`）由 `pnpm` 解析：

1. 改共享仓（如 `lieshou-core-web`）→ 提交 + push
2. 本端升级：`git -C open/core-web fetch origin main && git -C open/core-web checkout <commit>`
3. 本端提交 gitlink bump（`open/*` 指针变更）

> 纪律：共享仓提交后**立即** bump 各端 pin，避免 submodule 漂移。

## 关联仓库

- 共享层(开源):`https://gitlab.ts.huntercat.cn/huntercat-digital/lieshou-cloud-web`
- 后端底座(开源):`https://gitlab.ts.huntercat.cn/huntercat-digital/lieshou-cloud`
- 其他端(开源):`lieshou-cloud-desktop` · `lieshou-cloud-mobile` · `lieshou-cloud-mini-program`
- 商业主仓:`https://gitlab.ts.huntercat.cn/huntercat-digital/lieshou-cloud-pro`

## License

Apache-2.0,见 [LICENSE](LICENSE)。
