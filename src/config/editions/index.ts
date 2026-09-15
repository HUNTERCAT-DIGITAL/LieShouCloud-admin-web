/**
 * 版别聚合 + 客户注入（端自身骨架 · 类型来自共享契约 contract-types）。
 * 客户仓 deploy 生成 config/editions/<client>.extra.ts，glob 自动收集。
 * 2026-08-31 fix：withExtras 按当前 edition id 过滤 extra（多客户共存时
 * 不再把全部客户的 brandName/extraRoutes 叠加进每个构建）。
 */
import type { EditionConfig } from '@lieshoucloud/contract-types';

import { genericEdition } from './generic';

/** 端内已解析的 Edition（= 契约 EditionConfig + 端本地扩展字段） */
export type Edition = EditionConfig & {
  /** 欢迎页 hero 背景图（public 资源路径）· 缺省回退端内 `/hero.jpg` */
  heroImage?: string;
};

/** 客户注入的 Edition 增强（extraRoutes 等）
 *
 * `heroImage` 是本端**本地扩展**的字段（上游契约尚未收录）。
 * TODO(上游): `@lieshoucloud/contract-types` 下次发版时加 `heroImage?: string`，
 *   然后删掉本扩展与 prepare.mjs 生成物里的 `& { heroImage?: string }`。
 */
export type EditionExtra = Partial<Edition>;

export interface EditionExtraModule {
  default?: EditionExtra;
}

const EDITION_ENV_KEY = 'VITE_EDITION';

/** 部署版别：VITE_EDITION 构建期注入 → generic 兜底 */
export function resolveEditionId(): string {
  const env = (import.meta.env?.[EDITION_ENV_KEY] as string | undefined)?.trim();
  if (env) return env;
  return 'generic';
}

// glob 默认返回 { default: ... }（客户 extra 文件 default 导出；独立仓库无匹配）
const EXTRA_MODULES = import.meta.glob<EditionExtraModule>('./*.extra.ts', { eager: true });

/** 合并客户注入 → 完整 Edition（仅当前 edition 的 extra；客户字段覆盖；extraRoutes 追加） */
function withExtras(base: Edition): Edition {
  const id = resolveEditionId();
  const extras = Object.entries(EXTRA_MODULES)
    .filter(([p]) => p.includes(`/${id}.extra.ts`))
    .map(([, m]) => m.default)
    .filter((m): m is EditionExtra => !!m);
  if (extras.length === 0) return base;
  return extras.reduce<Edition>(
    (acc, m) => ({
      ...acc,
      ...m,
      extraRoutes: [...(acc.extraRoutes ?? []), ...(m.extraRoutes ?? [])],
    }),
    base,
  );
}

/** 当前部署版别配置（generic 基准 + 当前 edition 的 extra；非内置版别以 generic 为底） */
export function getEdition(): Edition {
  const id = resolveEditionId();
  if (id === 'generic') return withExtras(genericEdition);
  return withExtras({ ...genericEdition, id });
}
