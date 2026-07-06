import { describe, expect, it } from "vitest";
import type { FontScanResult } from "./types";
import { buildFontListText } from "./fontListText";

const sample: FontScanResult = {
  scannedAt: "2026-07-06T08:00:00.000Z",
  summary: {
    total: 3,
    matched: 2,
    vendorMatched: 1,
    regionalMatched: 1,
    systemProtected: 1,
  },
  warnings: ["部分字体路径无法解析"],
  fonts: [
    {
      id: "a",
      displayName: "Example Vendor Sans",
      registryName: "Example Vendor Sans (TrueType)",
      filePath: "C:\\Windows\\Fonts\\example-vendor.ttf",
      sourceKind: "windows",
      sourceLabel: "Windows 字体目录",
      matchLevel: "vendor",
      matchedTerms: ["Vendor"],
      isSystemProtectedLikely: true,
    },
    {
      id: "b",
      displayName: "Example CJK",
      registryName: "Example CJK (TrueType)",
      filePath: "C:\\Users\\me\\AppData\\Local\\Microsoft\\Windows\\Fonts\\example-cjk.ttf",
      sourceKind: "user",
      sourceLabel: "用户字体目录",
      matchLevel: "regional",
      matchedTerms: ["CJK"],
      isSystemProtectedLikely: false,
    },
    {
      id: "c",
      displayName: "Example Neutral",
      registryName: null,
      filePath: null,
      sourceKind: "unknown",
      sourceLabel: "未知来源",
      matchLevel: "none",
      matchedTerms: [],
      isSystemProtectedLikely: false,
    },
  ],
};

describe("buildFontListText", () => {
  it("exports summary and matched font details", () => {
    const text = buildFontListText(sample);

    expect(text).toContain("字体扫描报告");
    expect(text).toContain("总字体数: 3");
    expect(text).toContain("命中字体: 2");
    expect(text).toContain("Example Vendor Sans");
    expect(text).toContain("级别: vendor");
    expect(text).toContain("C:\\Windows\\Fonts\\example-vendor.ttf");
    expect(text).toContain("警告:");
    expect(text).not.toContain("Example Neutral");
  });
});
