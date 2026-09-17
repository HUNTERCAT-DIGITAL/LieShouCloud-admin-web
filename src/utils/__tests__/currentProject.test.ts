// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CURRENT_PROJECT_CHANGED_EVENT,
  CURRENT_PROJECT_STORAGE_KEY,
  getCurrentProjectId,
  persistCurrentProjectId,
  setCurrentProjectId,
} from '../currentProject';

describe('currentProject · 存储契约', () => {
  beforeEach(() => localStorage.clear());

  it('默认无值 → null', () => {
    expect(getCurrentProjectId()).toBeNull();
  });

  it('persistCurrentProjectId 只落盘、不广播（首屏默认项用）', () => {
    const listener = vi.fn();
    window.addEventListener(CURRENT_PROJECT_CHANGED_EVENT, listener);
    try {
      persistCurrentProjectId(3);
    } finally {
      window.removeEventListener(CURRENT_PROJECT_CHANGED_EVENT, listener);
    }

    expect(localStorage.getItem(CURRENT_PROJECT_STORAGE_KEY)).toBe('3');
    expect(listener).not.toHaveBeenCalled();
  });

  it('setCurrentProjectId 落盘并广播（业务页面据此重拉）', () => {
    const event = vi.fn();
    window.addEventListener(CURRENT_PROJECT_CHANGED_EVENT, event);
    try {
      setCurrentProjectId(8);
    } finally {
      window.removeEventListener(CURRENT_PROJECT_CHANGED_EVENT, event);
    }

    expect(getCurrentProjectId()).toBe(8);
    expect(event).toHaveBeenCalledTimes(1);
    const detail = (event.mock.calls[0][0] as CustomEvent<{ id: number | null }>).detail;
    expect(detail).toEqual({ id: 8 });
  });

  it('传 null → 删除键（回到"全部项目"）', () => {
    persistCurrentProjectId(5);
    persistCurrentProjectId(null);

    expect(localStorage.getItem(CURRENT_PROJECT_STORAGE_KEY)).toBeNull();
    expect(getCurrentProjectId()).toBeNull();
  });

  it('存储被禁用时不抛错（隐私模式）', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage disabled');
    });
    try {
      expect(() => setCurrentProjectId(1)).not.toThrow();
    } finally {
      spy.mockRestore();
    }
  });
});
