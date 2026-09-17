/**
 * 顶栏项目选择器（2026-09-01 · 多项目管理）.
 *
 * 显示当前查看的项目；下拉切换（存 localStorage，全局生效）。
 * 一个用户可管理多个项目 → 顶部明确当前数据范围；项目管理入口在右上角（管理员）。
 */
import { useEffect, useState } from 'react';
import { Dropdown, Tag, Typography, theme } from 'antd';
import { DownOutlined, ProjectOutlined } from '@ant-design/icons';

import {
  getCurrentProjectId,
  persistCurrentProjectId,
  setCurrentProjectId,
} from '../utils/currentProject';

// 客户 industry 能力可选匹配（客户包带 industry/api 才显示）；无客户包则整体隐藏。
// 路径必须相对本文件（src/components → 仓根 = 3 级）：写错时 glob 静默匹配 0 个文件，
// HAS_INDUSTRY_API=false → 整个切换器不渲染（E76 实测：生产产物里 WL={}，顶栏一直空着）。
// 用枚举而不是 `api*` 通配：后者会把 `api.*.test.ts` 一起 code-split 进产物。
const INDUSTRY_MODULES = import.meta.glob([
  '../../../packages/*/src/industry/api.ts',
  '../../../packages/*/src/industry/api/index.ts',
]);
const HAS_INDUSTRY_API = Object.keys(INDUSTRY_MODULES).length > 0;

type IndustryProject = { id: number; name: string; code?: string };

export default function ProjectSwitcher() {
  const { token } = theme.useToken();
  const [projects, setProjects] = useState<IndustryProject[]>([]);
  const [current, setCurrent] = useState<number | null>(null);

  useEffect(() => {
    // 无客户 industry 能力 → 不渲染
    if (!HAS_INDUSTRY_API) return;
    const path = Object.keys(INDUSTRY_MODULES).find((p) => p.endsWith('/api.ts') || p.endsWith('/api/index.ts'));
    if (!path) return;
    void INDUSTRY_MODULES[path]()
      .then((m) => (m as { listIotProjects?: () => Promise<IndustryProject[]> }).listIotProjects?.() ?? Promise.resolve([] as IndustryProject[]))
      .then((ps: IndustryProject[]) => {
        setProjects(ps);
        // 恢复上次选择；无则默认第一个（首个项目 = 最近创建）
        const saved = getCurrentProjectId();
        const valid = saved != null && ps.some((p) => p.id === saved);
        const next = valid ? saved : (ps[0]?.id ?? null);
        setCurrent(next);
        // 默认项也要落盘：业务页面按存储值过滤，否则"显示第一个项目、列表却是全量"
        if (!valid) persistCurrentProjectId(next);
      })
      .catch(() => {});
  }, []);

  if (!HAS_INDUSTRY_API) return null;

  const select = (id: number | null) => {
    setCurrent(id);
    // 落盘 + 广播：已挂载的列表页据此重新拉取（同标签页 storage 事件不触发）
    setCurrentProjectId(id);
  };

  const name = current != null ? projects.find((p) => p.id === current)?.name : null;
  // 仅一个项目时也展示（明确当前范围），无项目时隐藏
  if (projects.length === 0) return null;

  const items = [
    ...projects.map((p) => ({
      key: String(p.id),
      label: (
        <span>
          <ProjectOutlined style={{ marginRight: 6 }} />
          {p.name}
          {p.code ? <Typography.Text type="secondary" style={{ fontSize: 12 }}>（{p.code}）</Typography.Text> : null}
        </span>
      ),
    })),
  ];

  return (
    <Dropdown
      menu={{
        items,
        selectable: true,
        selectedKeys: current != null ? [String(current)] : [],
        onClick: ({ key }) => select(Number(key)),
      }}
      trigger={['click']}
    >
      <Tag
        style={{
          cursor: 'pointer',
          margin: 0,
          padding: '4px 10px',
          fontSize: 13,
          background: '#f5f8ff',
          border: '1px solid #d6e4ff',
          color: token.colorPrimary,
        }}
      >
        <ProjectOutlined style={{ marginRight: 6 }} />
        {name ?? '选择项目'}
        <DownOutlined style={{ marginLeft: 6, fontSize: 10 }} />
      </Tag>
    </Dropdown>
  );
}
