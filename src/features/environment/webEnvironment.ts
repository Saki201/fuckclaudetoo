import type {
  EmojiProbe,
  EnvironmentItem,
  ImpactLevel,
  UserAgentPreset,
  WebEnvironmentScanResult,
  WebEnvironmentSnapshot,
} from "./types";

export const USER_AGENT_PRESETS: UserAgentPreset[] = [
  {
    id: "actual",
    label: "实际 WebView UA",
    value: "",
  },
  {
    id: "chrome-windows-us",
    label: "Chrome Windows US",
    value:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  },
  {
    id: "edge-windows-us",
    label: "Edge Windows US",
    value:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0",
  },
  {
    id: "safari-macos-us",
    label: "Safari macOS US",
    value:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  },
];

export function scanWebEnvironment(simulatedUserAgent = ""): WebEnvironmentScanResult {
  const snapshot = captureWebEnvironment(simulatedUserAgent);
  return {
    scannedAt: `unix:${Math.floor(Date.now() / 1000)}`,
    snapshot,
    items: buildWebEnvironmentItems(snapshot),
  };
}

export function captureWebEnvironment(simulatedUserAgent = ""): WebEnvironmentSnapshot {
  const actualUserAgent = navigator.userAgent || "unknown";
  const intlOptions = Intl.DateTimeFormat().resolvedOptions();
  const language = navigator.language || intlOptions.locale || "unknown";
  const languages = Array.from(navigator.languages?.length ? navigator.languages : [language]);
  const trimmedUserAgent = simulatedUserAgent.trim();

  return {
    userAgent: trimmedUserAgent || actualUserAgent,
    actualUserAgent,
    isSimulatedUserAgent: Boolean(trimmedUserAgent),
    language,
    languages,
    intlLocale: intlOptions.locale || language,
    timeZone: intlOptions.timeZone || "unknown",
    timezoneOffsetMinutes: new Date().getTimezoneOffset(),
    emojiProbe: measureEmojiProbe(),
  };
}

export function buildWebEnvironmentItems(snapshot: WebEnvironmentSnapshot): EnvironmentItem[] {
  return [
    buildUserAgentItem(snapshot),
    buildLanguageItem(snapshot),
    buildLocaleItem(snapshot),
    buildTimeZoneItem(snapshot),
    buildEmojiItem(snapshot.emojiProbe),
  ];
}

function buildUserAgentItem(snapshot: WebEnvironmentSnapshot): EnvironmentItem {
  return {
    id: "webview-ua",
    title: "WebView UA",
    category: "webview",
    value: snapshot.userAgent,
    impactLevel: "low",
    reason: snapshot.isSimulatedUserAgent
      ? "当前显示使用内置 UA 模拟，仅影响助手内部测试结果，不修改系统或真实浏览器。"
      : "WebView UA 是应用内浏览器对网页暴露的浏览器版本线索。默认浏览器不会直接改变它。",
    advice: "可用内置 UA 预设做展示层模拟；真实网站访问仍以实际浏览器或 WebView 配置为准。",
    evidence: compactEvidence([
      `展示 UA: ${snapshot.userAgent}`,
      `实际 WebView UA: ${snapshot.actualUserAgent}`,
      snapshot.isSimulatedUserAgent ? "UA 模拟范围: 当前助手内部展示" : null,
    ]),
    settingsKey: null,
  };
}

function buildLanguageItem(snapshot: WebEnvironmentSnapshot): EnvironmentItem {
  const primaryChinese = isChineseLocale(snapshot.language);
  const anyChinese = snapshot.languages.some(isChineseLocale);
  const impactLevel: ImpactLevel = primaryChinese ? "high" : anyChinese ? "medium" : "info";

  return {
    id: "webview-language",
    title: "WebView 语言",
    category: "webview",
    value: `${snapshot.language}; ${snapshot.languages.join(", ")}`,
    impactLevel,
    reason: primaryChinese
      ? "WebView 主语言为中文，是强环境信号。"
      : anyChinese
        ? "WebView 候选语言包含中文，是中等强度环境信号。"
        : "WebView 语言列表未命中中文规则。",
    advice: "WebView 语言通常跟随系统语言和运行时环境；可先检查 Windows 语言设置。",
    evidence: [`navigator.language: ${snapshot.language}`, `navigator.languages: ${snapshot.languages.join(", ")}`],
    settingsKey: "language",
  };
}

function buildLocaleItem(snapshot: WebEnvironmentSnapshot): EnvironmentItem {
  const localeChinese = isChineseLocale(snapshot.intlLocale) || isChinaRegionValue(snapshot.intlLocale);

  return {
    id: "webview-locale",
    title: "Intl Locale",
    category: "webview",
    value: snapshot.intlLocale,
    impactLevel: localeChinese ? "high" : "info",
    reason: localeChinese
      ? "Intl locale 命中中文或中国区域格式规则。"
      : "Intl locale 未命中中文区域规则。",
    advice: "Intl locale 会影响日期、数字和货币格式，可通过系统语言和区域格式统一检查。",
    evidence: [`Intl locale: ${snapshot.intlLocale}`],
    settingsKey: "region",
  };
}

function buildTimeZoneItem(snapshot: WebEnvironmentSnapshot): EnvironmentItem {
  const namedChinaZone = isChinaTimeZone(snapshot.timeZone);
  const utc8 = snapshot.timezoneOffsetMinutes === -480;
  const impactLevel: ImpactLevel = namedChinaZone ? "high" : utc8 ? "medium" : "info";

  return {
    id: "webview-timezone",
    title: "Intl 时区",
    category: "webview",
    value: `${snapshot.timeZone} (${formatUtcOffset(snapshot.timezoneOffsetMinutes)})`,
    impactLevel,
    reason: namedChinaZone
      ? `Intl 时区为 ${snapshot.timeZone}，是强环境信号。`
      : utc8
        ? "WebView 时区偏移为 UTC+08:00，属于中等强度区域信号。"
        : "WebView 时区未命中高风险区域规则。",
    advice: "WebView 时区通常跟随系统时区；可打开 Windows 日期和时间设置核对。",
    evidence: [
      `Intl timeZone: ${snapshot.timeZone}`,
      `Date timezoneOffset: ${snapshot.timezoneOffsetMinutes}`,
    ],
    settingsKey: "timezone",
  };
}

function buildEmojiItem(probe: EmojiProbe): EnvironmentItem {
  return {
    id: "webview-emoji",
    title: "Emoji 渲染",
    category: "webview",
    value: probe.supported ? `${probe.rendererHint}; sample ${probe.sample}` : "canvas probe unavailable",
    impactLevel: probe.supported ? "low" : "info",
    reason: probe.supported
      ? "Emoji 渲染由 WebView、系统字体和图形栈共同决定，是弱设备线索。"
      : "当前环境无法运行 canvas Emoji 探针。",
    advice: "Emoji 结果仅用于提示渲染差异，不建议单独作为修改依据。",
    evidence: compactEvidence([
      `emoji sample: ${probe.sample}`,
      probe.width === null ? null : `emoji width: ${probe.width}`,
      probe.baselineWidth === null ? null : `baseline width: ${probe.baselineWidth}`,
    ]),
    settingsKey: "fonts",
  };
}

function measureEmojiProbe(): EmojiProbe {
  const sample = "😀";
  if (typeof document === "undefined") {
    return unavailableEmojiProbe(sample);
  }

  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) {
      return unavailableEmojiProbe(sample);
    }

    context.font = "32px 'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif";
    const width = roundMetric(context.measureText(sample).width);
    context.font = "32px sans-serif";
    const baselineWidth = roundMetric(context.measureText("A").width);

    return {
      supported: true,
      sample,
      width,
      baselineWidth,
      rendererHint: width > baselineWidth ? "colored-or-composed" : "monochrome-or-fallback",
    };
  } catch {
    return unavailableEmojiProbe(sample);
  }
}

function unavailableEmojiProbe(sample: string): EmojiProbe {
  return {
    supported: false,
    sample,
    width: null,
    baselineWidth: null,
    rendererHint: "unavailable",
  };
}

function roundMetric(value: number): number {
  return Math.round(value * 100) / 100;
}

function isChineseLocale(value: string): boolean {
  const normalized = value.toLowerCase();
  return normalized.startsWith("zh") || normalized.includes("chinese") || normalized.includes("中文");
}

function isChinaRegionValue(value: string): boolean {
  const normalized = value.toLowerCase();
  return normalized.endsWith("-cn") || normalized.includes("china") || normalized.includes("中国");
}

function isChinaTimeZone(value: string): boolean {
  const normalized = value.toLowerCase();
  return (
    normalized.includes("asia/shanghai") ||
    normalized.includes("asia/chongqing") ||
    normalized.includes("asia/urumqi") ||
    normalized.includes("hong_kong") ||
    normalized.includes("taipei")
  );
}

function formatUtcOffset(timezoneOffsetMinutes: number): string {
  const offsetMinutes = -timezoneOffsetMinutes;
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutes);
  return `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
}

function compactEvidence(values: Array<string | null>): string[] {
  return values.filter((value): value is string => Boolean(value));
}
