import { describe, expect, it } from 'vitest';

import type { Role } from '@lieshoucloud/contract-types/business/role';
import { assignableRoles, holdsNonAssignableRole, isPlatformAdmin } from '../rolePolicy';

const ROLES: Role[] = [
  {
    id: 1,
    code: 'PLATFORM_ADMIN',
    name: '平台管理员',
    scope: 'PLATFORM',
    system: true,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 2,
    code: 'TENANT_ADMIN',
    name: '租户管理员',
    scope: 'TENANT',
    system: true,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 3,
    code: 'DUTY_OFFICER',
    name: '值班员',
    scope: 'TENANT',
    system: true,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 4,
    code: 'USER',
    name: '普通用户',
    scope: 'TENANT',
    system: true,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 5,
    code: 'CUSTOM_PLATFORM',
    name: '平台自定义',
    scope: 'PLATFORM',
    system: false,
    createdAt: '2026-01-01T00:00:00Z',
  },
];

describe('rolePolicy', () => {
  it('isPlatformAdmin：仅 PLATFORM_ADMIN 为真', () => {
    expect(isPlatformAdmin(['PLATFORM_ADMIN', 'USER'])).toBe(true);
    expect(isPlatformAdmin(['TENANT_ADMIN'])).toBe(false);
    expect(isPlatformAdmin(undefined)).toBe(false);
  });

  it('isPlatformAdmin：null 也为 false', () => {
    expect(isPlatformAdmin(null)).toBe(false);
  });

  it('assignableRoles：平台管理员可见全部', () => {
    expect(assignableRoles(ROLES, ['PLATFORM_ADMIN']).map((r) => r.code)).toEqual(
      ROLES.map((r) => r.code),
    );
  });

  it('assignableRoles：租户管理员仅可见租户域', () => {
    expect(assignableRoles(ROLES, ['TENANT_ADMIN']).map((r) => r.code)).toEqual([
      'TENANT_ADMIN',
      'DUTY_OFFICER',
      'USER',
    ]);
  });

  it('assignableRoles：更低角色不可见任何角色', () => {
    expect(assignableRoles(ROLES, ['USER'])).toEqual([]);
    expect(assignableRoles(ROLES, undefined)).toEqual([]);
  });

  it('holdsNonAssignableRole：目标持平台域角色且调用者非平台管理员 → true', () => {
    expect(holdsNonAssignableRole(['PLATFORM_ADMIN'], ROLES, ['TENANT_ADMIN'])).toBe(true);
    expect(holdsNonAssignableRole(['CUSTOM_PLATFORM'], ROLES, ['TENANT_ADMIN'])).toBe(true);
  });

  it('holdsNonAssignableRole：目标仅持可授角色 → false', () => {
    expect(holdsNonAssignableRole(['USER', 'DUTY_OFFICER'], ROLES, ['TENANT_ADMIN'])).toBe(false);
    expect(holdsNonAssignableRole(['PLATFORM_ADMIN'], ROLES, ['PLATFORM_ADMIN'])).toBe(false);
  });

  it('holdsNonAssignableRole：roles 字典为空列表时 fail-closed（判只读）', () => {
    expect(holdsNonAssignableRole(['USER'], [], ['TENANT_ADMIN'])).toBe(true);
    expect(holdsNonAssignableRole([], [], ['TENANT_ADMIN'])).toBe(false);
  });
});
