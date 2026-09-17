/**
 * 当前项目（租户内多项目切换）· 顶栏 ProjectSwitcher 写入、业务页面读取。
 *
 * 上游通用端不得依赖具体客户包，故与客户包（`packages/<client>/src/industry/utils/project.ts`）
 * 只共享两个字符串契约，两侧各持一份同名字面量（**改动必须同步**）：
 *   - 存储键 `lieshoucloud:current-project`（localStorage，全局生效）
 *   - 变更事件 `lieshoucloud:current-project-changed`（CustomEvent，detail 为 `{ id }`）
 *
 * 为什么要发事件：同一标签页内 `localStorage.setItem` **不会**触发 `storage` 事件，
 * 已挂载的列表页收不到"项目已切换"的信号 → 切换后仍展示旧项目的数据（E76）。
 */

/** localStorage 键（与客户包约定，勿单边改） */
export const CURRENT_PROJECT_STORAGE_KEY = 'lieshoucloud:current-project';

/** 切换广播事件名（与客户包约定，勿单边改） */
export const CURRENT_PROJECT_CHANGED_EVENT = 'lieshoucloud:current-project-changed';

/** 当前项目 id（未选择 → null，语义 = 不过滤/全部） */
export function getCurrentProjectId(): number | null {
  try {
    const v = localStorage.getItem(CURRENT_PROJECT_STORAGE_KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

/** 仅落盘、不广播（首屏"默认第一个项目"用，避免多余的重新拉取） */
export function persistCurrentProjectId(id: number | null): void {
  try {
    if (id == null) localStorage.removeItem(CURRENT_PROJECT_STORAGE_KEY);
    else localStorage.setItem(CURRENT_PROJECT_STORAGE_KEY, String(id));
  } catch {
    // 隐私模式/存储被禁用：忽略——本次会话内仍按内存态显示
  }
}

/** 切换当前项目：落盘 + 广播（业务页面据此重新拉取） */
export function setCurrentProjectId(id: number | null): void {
  persistCurrentProjectId(id);
  window.dispatchEvent(new CustomEvent(CURRENT_PROJECT_CHANGED_EVENT, { detail: { id } }));
}
