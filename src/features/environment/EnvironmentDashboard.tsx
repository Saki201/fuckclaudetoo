import { invoke } from "@tauri-apps/api/core";
import { useMemo, useState } from "react";
import { FontInventoryPage } from "../fonts/FontInventoryPage";
import type { FontScanResult } from "../fonts/types";
import type {
  EnvironmentItem,
  ImpactLevel,
  SystemEnvironmentScanResult,
  WebEnvironmentScanResult,
} from "./types";
import { scanWebEnvironment, USER_AGENT_PRESETS } from "./webEnvironment";

type DashboardPage = "overview" | "system" | "webview" | "fonts";

const DASHBOARD_PAGES: Array<{ key: DashboardPage; label: string }> = [
  { key: "overview", label: "总览" },
  { key: "system", label: "系统" },
  { key: "webview", label: "WebView" },
  { key: "fonts", label: "字体" },
];

function impactLabel(level: ImpactLevel): string {
  if (level === "high") return "高影响";
  if (level === "medium") return "中影响";
  if (level === "low") return "低影响";
  return "提示";
}

function impactClass(level: ImpactLevel): string {
  return `impact-badge impact-badge--${level}`;
}

function countByLevel(items: EnvironmentItem[], level: ImpactLevel): number {
  return items.filter((item) => item.impactLevel === level).length;
}

function buildFontEnvironmentItem(result: FontScanResult | null): EnvironmentItem | null {
  if (!result) return null;

  const impactLevel: ImpactLevel =
    result.summary.vendorMatched > 0
      ? "medium"
      : result.summary.regionalMatched > 0
        ? "low"
        : "info";

  return {
    id: "fonts-summary",
    title: "字体清单",
    category: "fonts",
    value: `${result.summary.matched}/${result.summary.total} 个字体命中规则`,
    impactLevel,
    reason:
      result.summary.matched > 0
        ? "字体列表包含区域字体或厂商字体，可作为环境一致性线索。"
        : "字体列表未命中当前内置字体规则。",
    advice: "可查看下方字体清单，必要时打开字体位置核对来源；本工具不自动删除或禁用字体。",
    evidence: [
      `厂商字体: ${result.summary.vendorMatched}`,
      `区域字体: ${result.summary.regionalMatched}`,
      `可能受系统保护: ${result.summary.systemProtected}`,
    ],
    settingsKey: "fonts",
  };
}

function Section({
  title,
  items,
  emptyText,
  onOpenSettings,
}: {
  title: string;
  items: EnvironmentItem[];
  emptyText: string;
  onOpenSettings: (settingsKey: string) => void;
}) {
  return (
    <section className="diagnostic-section">
      <div className="section-heading">
        <h2>{title}</h2>
        <span>{items.length} 项</span>
      </div>
      {items.length === 0 ? (
        <p className="empty-state">{emptyText}</p>
      ) : (
        <div className="diagnostic-list">
          {items.map((item) => (
            <article className="diagnostic-card" key={item.id}>
              <div className="diagnostic-card__top">
                <div>
                  <span className={impactClass(item.impactLevel)}>{impactLabel(item.impactLevel)}</span>
                  <h3>{item.title}</h3>
                </div>
                {item.settingsKey && (
                  <button type="button" onClick={() => onOpenSettings(item.settingsKey!)}>
                    打开设置
                  </button>
                )}
              </div>
              <p className="diagnostic-value">{item.value}</p>
              <p>{item.reason}</p>
              <p className="advice">{item.advice}</p>
              {item.evidence.length > 0 && (
                <ul className="evidence-list">
                  {item.evidence.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function OverviewPage({
  items,
  hasResult,
  onOpenSettings,
}: {
  items: EnvironmentItem[];
  hasResult: boolean;
  onOpenSettings: (settingsKey: string) => void;
}) {
  const focusedItems = items.filter(
    (item) => item.impactLevel === "high" || item.impactLevel === "medium",
  );

  return (
    <section className="overview-page">
      <div className="section-heading">
        <h2>总览</h2>
        <span>{hasResult ? `${focusedItems.length} 个重点项` : "等待扫描"}</span>
      </div>
      {!hasResult ? (
        <p className="empty-state">点击一键扫描后，这里会优先展示需要关注的高影响和中影响项目。</p>
      ) : focusedItems.length === 0 ? (
        <p className="empty-state">当前没有高影响或中影响项目。可以进入各分页查看完整检测证据。</p>
      ) : (
        <div className="overview-list">
          {focusedItems.map((item) => (
            <article className="diagnostic-card overview-card" key={item.id}>
              <div className="diagnostic-card__top">
                <div>
                  <span className={impactClass(item.impactLevel)}>{impactLabel(item.impactLevel)}</span>
                  <h3>{item.title}</h3>
                </div>
                {item.settingsKey && (
                  <button type="button" onClick={() => onOpenSettings(item.settingsKey!)}>
                    打开设置
                  </button>
                )}
              </div>
              <p className="diagnostic-value">{item.value}</p>
              <p>{item.reason}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function EnvironmentDashboard() {
  const [systemResult, setSystemResult] = useState<SystemEnvironmentScanResult | null>(null);
  const [webResult, setWebResult] = useState<WebEnvironmentScanResult | null>(null);
  const [fontResult, setFontResult] = useState<FontScanResult | null>(null);
  const [uaPresetId, setUaPresetId] = useState("actual");
  const [activePage, setActivePage] = useState<DashboardPage>("overview");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const selectedPreset =
    USER_AGENT_PRESETS.find((preset) => preset.id === uaPresetId) ?? USER_AGENT_PRESETS[0];
  const fontItem = useMemo(() => buildFontEnvironmentItem(fontResult), [fontResult]);
  const allItems = useMemo(
    () => [
      ...(systemResult?.items ?? []),
      ...(webResult?.items ?? []),
      ...(fontItem ? [fontItem] : []),
    ],
    [fontItem, systemResult?.items, webResult?.items],
  );
  const hasResult = Boolean(systemResult || webResult || fontResult);

  function pageCount(page: DashboardPage): number {
    if (page === "overview") return allItems.length;
    if (page === "system") return systemResult?.items.length ?? 0;
    if (page === "webview") return webResult?.items.length ?? 0;
    return fontResult?.summary.matched ?? 0;
  }

  async function runScan() {
    setBusy(true);
    setMessage("");
    setWebResult(scanWebEnvironment(selectedPreset.id === "actual" ? "" : selectedPreset.value));

    try {
      const [nextSystem, nextFonts] = await Promise.all([
        invoke<SystemEnvironmentScanResult>("scan_system_environment"),
        invoke<FontScanResult>("scan_fonts"),
      ]);
      setSystemResult(nextSystem);
      setFontResult(nextFonts);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  async function openSettings(settingsKey: string) {
    try {
      await invoke("open_system_settings_page", { settingsKey });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <main className="app-shell dashboard-shell">
      <section className="dashboard-hero">
        <div>
          <p className="eyebrow">Windows 桌面环境助手</p>
          <h1>环境一致性扫描</h1>
          <p className="hero-copy">
            一次扫描系统时区、语言、区域、默认浏览器、设备信息、WebView UA、Emoji 和字体清单。
          </p>
        </div>
        <div className="scan-actions">
          <label htmlFor="ua-preset">UA 预设测试</label>
          <select
            id="ua-preset"
            value={uaPresetId}
            onChange={(event) => setUaPresetId(event.target.value)}
            disabled={busy}
          >
            {USER_AGENT_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
          <p className="field-hint">仅用于本应用内部诊断，不修改真实浏览器</p>
          <button className="primary-button" type="button" onClick={runScan} disabled={busy}>
            {busy ? "检测中..." : hasResult ? "重新检测" : "一键扫描"}
          </button>
        </div>
      </section>

      {message && <p className="notice">{message}</p>}

      <section className="summary-grid" aria-label="环境扫描摘要">
        <div className="summary-item">
          <span>高影响</span>
          <strong>{countByLevel(allItems, "high")}</strong>
        </div>
        <div className="summary-item">
          <span>中影响</span>
          <strong>{countByLevel(allItems, "medium")}</strong>
        </div>
        <div className="summary-item">
          <span>低影响</span>
          <strong>{countByLevel(allItems, "low")}</strong>
        </div>
        <div className="summary-item">
          <span>总项目</span>
          <strong>{allItems.length}</strong>
        </div>
      </section>

      <nav className="dashboard-tabs" role="tablist" aria-label="检测结果分页">
        {DASHBOARD_PAGES.map((page) => (
          <button
            id={`dashboard-tab-${page.key}`}
            key={page.key}
            type="button"
            role="tab"
            aria-selected={activePage === page.key}
            aria-controls={`dashboard-panel-${page.key}`}
            className={activePage === page.key ? "tab-button is-active" : "tab-button"}
            onClick={() => setActivePage(page.key)}
          >
            <span>{page.label}</span>
            <strong>{pageCount(page.key)}</strong>
          </button>
        ))}
      </nav>

      <section
        id={`dashboard-panel-${activePage}`}
        className="page-panel"
        role="tabpanel"
        aria-labelledby={`dashboard-tab-${activePage}`}
      >
        {activePage === "overview" && (
          <OverviewPage items={allItems} hasResult={hasResult} onOpenSettings={openSettings} />
        )}

        {activePage === "system" && (
          <Section
            title="系统环境"
            items={systemResult?.items ?? []}
            emptyText="等待扫描系统时区、语言、区域、默认浏览器和设备信息。"
            onOpenSettings={openSettings}
          />
        )}

        {activePage === "webview" && (
          <Section
            title="WebView 环境"
            items={webResult?.items ?? []}
            emptyText="等待扫描应用内部 WebView 的 UA、语言、Intl 和 Emoji 渲染。"
            onOpenSettings={openSettings}
          />
        )}

        {activePage === "fonts" && (
          <div className="font-page">
            <Section
              title="字体清单"
              items={fontItem ? [fontItem] : []}
              emptyText="等待扫描字体注册表和用户字体目录。"
              onOpenSettings={openSettings}
            />
            <FontInventoryPage result={fontResult} busy={busy} embedded onScan={runScan} />
          </div>
        )}
      </section>
    </main>
  );
}
