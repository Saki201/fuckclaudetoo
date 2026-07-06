export type ImpactLevel = "info" | "low" | "medium" | "high";

export type EnvironmentCategory = "system" | "browser" | "device" | "webview" | "fonts";

export interface EnvironmentItem {
  id: string;
  title: string;
  category: EnvironmentCategory | string;
  value: string;
  impactLevel: ImpactLevel;
  reason: string;
  advice: string;
  evidence: string[];
  settingsKey?: string | null;
}

export interface SystemEnvironmentScanResult {
  scannedAt: string;
  items: EnvironmentItem[];
  warnings: string[];
}

export interface EmojiProbe {
  supported: boolean;
  sample: string;
  width: number | null;
  baselineWidth: number | null;
  rendererHint: "colored-or-composed" | "monochrome-or-fallback" | "unavailable";
}

export interface WebEnvironmentSnapshot {
  userAgent: string;
  actualUserAgent: string;
  isSimulatedUserAgent: boolean;
  language: string;
  languages: string[];
  intlLocale: string;
  timeZone: string;
  timezoneOffsetMinutes: number;
  emojiProbe: EmojiProbe;
}

export interface WebEnvironmentScanResult {
  scannedAt: string;
  snapshot: WebEnvironmentSnapshot;
  items: EnvironmentItem[];
}

export interface UserAgentPreset {
  id: string;
  label: string;
  value: string;
}
