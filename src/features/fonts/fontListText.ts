import type { FontRecord, FontScanResult } from "./types";

function describeFont(font: FontRecord): string {
  const path = font.filePath ?? "(无路径)";
  const terms = font.matchedTerms.length ? font.matchedTerms.join(", ") : "(无)";

  return [
    `- ${font.displayName}`,
    `  级别: ${font.matchLevel}`,
    `  来源: ${font.sourceLabel}`,
    `  路径: ${path}`,
    `  匹配: ${terms}`,
    `  系统保护可能性: ${font.isSystemProtectedLikely ? "是" : "否"}`,
  ].join("\n");
}

export function buildFontListText(result: FontScanResult): string {
  const matched = result.fonts.filter((font) => font.matchLevel !== "none");
  const lines = [
    "字体扫描报告",
    `扫描时间: ${result.scannedAt}`,
    "",
    `总字体数: ${result.summary.total}`,
    `命中字体: ${result.summary.matched}`,
    `厂商字体命中: ${result.summary.vendorMatched}`,
    `区域字体命中: ${result.summary.regionalMatched}`,
    `可能受系统保护: ${result.summary.systemProtected}`,
    "",
    "命中详情:",
    matched.length ? matched.map(describeFont).join("\n\n") : "(无命中字体)",
  ];

  if (result.warnings.length) {
    lines.push("", "警告:", ...result.warnings.map((warning) => `- ${warning}`));
  }

  return lines.join("\n");
}
