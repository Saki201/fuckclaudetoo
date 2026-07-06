import { invoke } from "@tauri-apps/api/core";
import { useMemo, useState } from "react";
import { buildFontListText } from "./fontListText";
import type { FontRecord, FontScanResult } from "./types";

type FilterMode = "matched" | "all" | "vendor" | "regional";

export interface FontInventoryPageProps {
  result?: FontScanResult | null;
  busy?: boolean;
  message?: string;
  embedded?: boolean;
  onScan?: () => Promise<void> | void;
}

function levelLabel(font: FontRecord): string {
  if (font.matchLevel === "vendor") return "厂商字体";
  if (font.matchLevel === "regional") return "区域字体";
  return "未命中";
}

function levelClass(font: FontRecord): string {
  return `level level--${font.matchLevel}`;
}

function filterFonts(fonts: FontRecord[], mode: FilterMode): FontRecord[] {
  if (mode === "all") return fonts;
  if (mode === "matched") return fonts.filter((font) => font.matchLevel !== "none");
  return fonts.filter((font) => font.matchLevel === mode);
}

export function FontInventoryPage({
  result,
  busy,
  message,
  embedded = false,
  onScan,
}: FontInventoryPageProps = {}) {
  const [internalResult, setInternalResult] = useState<FontScanResult | null>(null);
  const [filter, setFilter] = useState<FilterMode>("matched");
  const [internalBusy, setInternalBusy] = useState(false);
  const [localMessage, setLocalMessage] = useState("");

  const effectiveResult = result !== undefined ? result : internalResult;
  const effectiveBusy = busy ?? internalBusy;
  const effectiveMessage = message ?? localMessage;

  async function scan() {
    if (onScan) {
      await onScan();
      return;
    }

    setInternalBusy(true);
    setLocalMessage("");
    try {
      const next = await invoke<FontScanResult>("scan_fonts");
      setInternalResult(next);
    } catch (error) {
      setLocalMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setInternalBusy(false);
    }
  }

  async function reveal(font: FontRecord) {
    if (!font.filePath) {
      setLocalMessage("该字体没有可打开的文件路径");
      return;
    }

    try {
      await invoke("reveal_font_file", { path: font.filePath });
    } catch (error) {
      setLocalMessage(error instanceof Error ? error.message : String(error));
    }
  }

  async function copyList() {
    if (!effectiveResult) return;

    await navigator.clipboard.writeText(buildFontListText(effectiveResult));
    setLocalMessage("字体清单已复制");
  }

  const visibleFonts = useMemo(
    () => filterFonts(effectiveResult?.fonts ?? [], filter),
    [filter, effectiveResult?.fonts],
  );

  const content = (
    <>
      <section className="hero">
        <div>
          <p className="eyebrow">Windows 桌面环境助手</p>
          <h1>字体扫描</h1>
          <p className="hero-copy">
            扫描 Windows 字体注册表和用户字体目录，标记区域字体与厂商字体，显示路径和可能来源。
          </p>
        </div>
        <button className="primary-button" type="button" onClick={scan} disabled={effectiveBusy}>
          {effectiveBusy ? "扫描中..." : effectiveResult ? "重新扫描" : "开始扫描"}
        </button>
      </section>

      {effectiveMessage && <p className="notice">{effectiveMessage}</p>}

      {effectiveResult && (
        <>
          <section className="summary-grid" aria-label="扫描摘要">
            <div className="summary-item">
              <span>总字体</span>
              <strong>{effectiveResult.summary.total}</strong>
            </div>
            <div className="summary-item">
              <span>命中</span>
              <strong>{effectiveResult.summary.matched}</strong>
            </div>
            <div className="summary-item">
              <span>厂商字体</span>
              <strong>{effectiveResult.summary.vendorMatched}</strong>
            </div>
            <div className="summary-item">
              <span>区域字体</span>
              <strong>{effectiveResult.summary.regionalMatched}</strong>
            </div>
          </section>

          <section className="toolbar">
            <div className="segmented" role="group" aria-label="字体筛选">
              {(["matched", "vendor", "regional", "all"] as FilterMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={filter === mode ? "is-active" : ""}
                  onClick={() => setFilter(mode)}
                >
                  {mode === "matched"
                    ? "命中"
                    : mode === "vendor"
                      ? "厂商"
                      : mode === "regional"
                        ? "区域"
                        : "全部"}
                </button>
              ))}
            </div>
            <button className="secondary-button" type="button" onClick={copyList}>
              复制字体清单
            </button>
          </section>

          {effectiveResult.warnings.length > 0 && (
            <section className="warning-list">
              {effectiveResult.warnings.map((warning) => (
                <p key={warning}>{warning}</p>
              ))}
            </section>
          )}

          <section className="font-list">
            {visibleFonts.map((font) => (
              <article className="font-row" key={font.id}>
                <div className="font-main">
                  <span className={levelClass(font)}>{levelLabel(font)}</span>
                  <h2>{font.displayName}</h2>
                  <p>{font.sourceLabel}</p>
                  <code>{font.filePath ?? "无文件路径"}</code>
                  {font.matchedTerms.length > 0 && (
                    <p className="terms">匹配: {font.matchedTerms.join(", ")}</p>
                  )}
                </div>
                <div className="font-actions">
                  {font.isSystemProtectedLikely && <span className="guard">可能受系统保护</span>}
                  <button type="button" onClick={() => reveal(font)} disabled={!font.filePath}>
                    打开位置
                  </button>
                </div>
              </article>
            ))}
          </section>
        </>
      )}
    </>
  );

  if (embedded) {
    return <section className="font-panel">{content}</section>;
  }

  return <main className="app-shell">{content}</main>;
}
