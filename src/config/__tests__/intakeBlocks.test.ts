/**
 * intakeBlocks 纯逻辑单测（P1 · 备忘录化 Task5 · 诉求正文流摘要/角标）.
 * admin-web vitest node 环境；相对路径 import 客户包源码（同 workspaceLogic.test.ts / workItemActions.test.ts）。
 */
import { describe, expect, it } from "vitest";

import {
  countBlocksByKind,
  firstTextPreview,
} from "../../../../packages/legalmind/src/pages/admin/components/case/intakeBlocks";
import type { IntakeBlockItem, IntakeBlockKind } from "../../../../packages/legalmind/src/api";

/** 快速构造块：只关心 kind/seq/text（其余字段给缺省值） */
function blk(p: { id: number; kind: IntakeBlockKind; seq: number; text?: string; fileName?: string }): IntakeBlockItem {
  return { sizeBytes: 0, ...p };
}

describe("countBlocksByKind", () => {
  it("混合块按 kind 分桶计数", () => {
    const blocks = [
      blk({ id: 1, kind: "IMAGE", seq: 0 }),
      blk({ id: 2, kind: "TEXT", seq: 1, text: "诉求正文" }),
      blk({ id: 3, kind: "FILE", seq: 2, fileName: "合同.pdf" }),
      blk({ id: 4, kind: "AUDIO", seq: 3 }),
      blk({ id: 5, kind: "IMAGE", seq: 4 }),
      blk({ id: 6, kind: "TEXT", seq: 5, text: "补充说明" }),
    ];
    expect(countBlocksByKind(blocks)).toEqual({ images: 2, files: 1, audios: 1, texts: 2 });
  });

  it("空数组 → 全零（列表角标兜底）", () => {
    expect(countBlocksByKind([])).toEqual({ images: 0, files: 0, audios: 0, texts: 0 });
  });

  it("只含文件/图片时其余为 0", () => {
    const blocks = [
      blk({ id: 1, kind: "IMAGE", seq: 0 }),
      blk({ id: 2, kind: "FILE", seq: 1, fileName: "证据.pdf" }),
    ];
    expect(countBlocksByKind(blocks)).toEqual({ images: 1, files: 1, audios: 0, texts: 0 });
  });
});

describe("firstTextPreview", () => {
  it("跳过 IMAGE 取首个非空 TEXT，并 trim 首尾空白", () => {
    const blocks = [
      blk({ id: 1, kind: "IMAGE", seq: 0 }),
      blk({ id: 2, kind: "TEXT", seq: 1, text: "  客户诉求：评估胜诉可能  " }),
    ];
    expect(firstTextPreview(blocks)).toBe("客户诉求：评估胜诉可能");
  });

  it("按 seq 升序取第一个 TEXT（输入乱序不依赖数组顺序）", () => {
    const blocks = [
      blk({ id: 3, kind: "TEXT", seq: 5, text: "后段正文" }),
      blk({ id: 2, kind: "TEXT", seq: 2, text: "先段正文" }),
    ];
    expect(firstTextPreview(blocks)).toBe("先段正文");
  });

  it("空文本 TEXT 块被跳过，取后续非空块", () => {
    const blocks = [
      blk({ id: 1, kind: "TEXT", seq: 1, text: "   " }),
      blk({ id: 2, kind: "TEXT", seq: 2, text: "  真实正文\n换行  " }),
    ];
    expect(firstTextPreview(blocks)).toBe("真实正文\n换行");
  });

  it("无 TEXT 块 / 空数组 → 空串", () => {
    const blocks = [
      blk({ id: 1, kind: "FILE", seq: 0, fileName: "a.pdf" }),
      blk({ id: 2, kind: "IMAGE", seq: 1 }),
    ];
    expect(firstTextPreview(blocks)).toBe("");
    expect(firstTextPreview([])).toBe("");
  });

  it("maxLen 截断；缺省不截", () => {
    const blocks = [blk({ id: 1, kind: "TEXT", seq: 0, text: "一二三四五六七八九十" })];
    expect(firstTextPreview(blocks, 4)).toBe("一二三四");
    expect(firstTextPreview(blocks)).toBe("一二三四五六七八九十");
  });
});
