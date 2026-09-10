/**
 * 用户管理 · 角色授予策略（2026-09-09 · 低级管理员不可授予超出自身级别角色的前端口径）.
 *
 * 与后端 RoleAssignmentGuard 同口径：PLATFORM_ADMIN 可授全部；TENANT_ADMIN 仅 scope=TENANT；
 * 其余角色无授予权。前端仅做体验层过滤，后端仍强制校验。
 */
import type { Role } from '@lieshoucloud/contract-types/business/role';

const PLATFORM_ADMIN = 'PLATFORM_ADMIN';
const TENANT_ADMIN = 'TENANT_ADMIN';

export function isPlatformAdmin(callerRoles: readonly string[] | undefined | null): boolean {
  return (callerRoles ?? []).includes(PLATFORM_ADMIN);
}

/** 调用者可授予的角色定义列表 */
export function assignableRoles(
  roles: readonly Role[],
  callerRoles: readonly string[] | undefined | null,
): Role[] {
  if (isPlatformAdmin(callerRoles)) return [...roles];
  if ((callerRoles ?? []).includes(TENANT_ADMIN)) return roles.filter((r) => r.scope === 'TENANT');
  return [];
}

/** 目标用户当前角色是否含调用者不可授予的角色（→ 角色字段应只读） */
export function holdsNonAssignableRole(
  userRoleCodes: readonly string[] | undefined | null,
  roles: readonly Role[],
  callerRoles: readonly string[] | undefined | null,
): boolean {
  if (isPlatformAdmin(callerRoles)) return false;
  const assignable = new Set(assignableRoles(roles, callerRoles).map((r) => r.code));
  return (userRoleCodes ?? []).some((code) => !assignable.has(code));
}
