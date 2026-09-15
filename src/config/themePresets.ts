/**
 * 全局主题色预设与持久化（版别之上可用户选择 · 2026-09）.
 *
 * 默认取 edition.primaryColor；用户可从预设切换并记忆（localStorage），
 * 刷新/重登保持。antd token colorPrimary 在 main.tsx 统一读取（并同步 --ls-primary）。
 */
export interface ThemePreset {
  name: string;
  color: string;
}

/** 预设色板（通用中性色 · 版别品牌色来自 edition.primaryColor，不写死在预设里） */
export const THEME_PRESETS: ThemePreset[] = [
  { name: '经典蓝', color: '#1677ff' },
  { name: '藏青', color: '#003a8c' },
  { name: '青碧', color: '#13c2c2' },
  { name: '罗兰紫', color: '#722ed1' },
  { name: '暖橙', color: '#fa8c16' },
  { name: '朱红', color: '#f5222d' },
  { name: '石墨', color: '#595959' },
];

const KEY = 'lieshoucloud:themeColor';

export function readThemeColor(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setThemeColor(color: string): void {
  try {
    localStorage.setItem(KEY, color);
  } catch {
    /* ignore */
  }
}

export function isPreset(color?: string | null): boolean {
  return !!color && THEME_PRESETS.some((p) => p.color === color);
}
