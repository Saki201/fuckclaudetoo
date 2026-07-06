export type FontMatchLevel = "none" | "regional" | "vendor";

export type FontSourceKind =
  | "windows"
  | "user"
  | "office"
  | "wps"
  | "adobe"
  | "app"
  | "unknown";

export interface FontRecord {
  id: string;
  displayName: string;
  registryName: string | null;
  filePath: string | null;
  sourceKind: FontSourceKind;
  sourceLabel: string;
  matchLevel: FontMatchLevel;
  matchedTerms: string[];
  isSystemProtectedLikely: boolean;
}

export interface FontScanSummary {
  total: number;
  matched: number;
  vendorMatched: number;
  regionalMatched: number;
  systemProtected: number;
}

export interface FontScanResult {
  scannedAt: string;
  summary: FontScanSummary;
  fonts: FontRecord[];
  warnings: string[];
}
