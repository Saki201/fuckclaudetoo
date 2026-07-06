# Font Inventory MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first independent Windows desktop assistant slice: scan installed fonts, mark matched fonts, show path/source, open font location, copy font list, and rescan.

**Architecture:** Create a new clean-room Tauri desktop app in `I:\claduefuck\fuckclaudetoo`. Rust commands enumerate Windows font registry entries and font directories, classify matches with this project's own font dictionary, and expose structured results to a React UI. The UI renders a focused font dashboard with scan, filter, open-location, copy, and rescan actions.

**Tech Stack:** Tauri + React + Vite + TypeScript + Rust, pnpm, Vitest for frontend pure tests, Rust unit tests for font classification.

---

## Scope

Implement only the first MVP slice:

- Automatic font scan.
- Mark matched fonts.
- Show font path and likely source.
- Open font file location.
- Copy font inventory as text.
- Rescan.
- No font deletion.
- No font disabling.
- No browser injection.
- No real browser UA modification.
- No system setting modification in this first implementation batch.

## Clean-Room Constraint

Do not copy, import, or call code from `I:\claduefuck\FuckClaude`.

Allowed inputs:

- General product requirement from `docs/DESIGN.md`.
- Windows platform behavior and public API knowledge.
- Tauri/React/Rust official docs.

The implementation must define its own module names, types, matching rules, styles, and UI.

## File Structure

The project directory currently contains docs only. The implementation will add the app files.

Expected created/modified files:

- Create via scaffold/copy: `package.json`
- Create via scaffold/copy: `index.html`
- Create via scaffold/copy: `vite.config.ts`
- Create via scaffold/copy: `tsconfig.json`
- Create via scaffold/copy: `src/main.tsx`
- Create via scaffold/copy: `src/App.tsx`
- Create: `src/styles.css`
- Create: `src/features/fonts/types.ts`
- Create: `src/features/fonts/fontListText.ts`
- Create: `src/features/fonts/fontListText.test.ts`
- Create: `src/features/fonts/FontInventoryPage.tsx`
- Create: `src/features/fonts/FontInventoryPage.test.tsx`
- Create via scaffold/copy: `src-tauri/Cargo.toml`
- Create via scaffold/copy: `src-tauri/tauri.conf.json`
- Create via scaffold/copy: `src-tauri/src/main.rs`
- Create: `src-tauri/src/font_rules.rs`
- Create: `src-tauri/src/font_inventory.rs`
- Create: `src-tauri/src/path_actions.rs`

Do not remove `docs/DESIGN.md` or this plan file.

## Commands and Environment

Use PowerShell on Windows.

Project root:

```powershell
Set-Location I:\claduefuck\fuckclaudetoo
```

The user currently prohibits git commit/push/pull/merge/rebase/reset. Treat each "checkpoint" as a status/diff check only.

---

### Task 1: Scaffold The Independent Tauri App

**Files:**
- Create: `package.json`
- Create: `index.html`
- Create: `vite.config.ts`
- Create: `tsconfig.json`
- Create: `src/main.tsx`
- Create: `src/App.tsx`
- Create: `src-tauri/Cargo.toml`
- Create: `src-tauri/tauri.conf.json`
- Create: `src-tauri/src/main.rs`

- [ ] **Step 1: Create a temporary Tauri React TypeScript scaffold**

Because `I:\claduefuck\fuckclaudetoo` is not empty, scaffold into a temporary sibling first.

Run:

```powershell
Set-Location I:\claduefuck
pnpm create tauri-app@latest fuckclaudetoo-scaffold
```

When prompted, choose:

```text
Package manager: pnpm
UI template: React
UI flavor: TypeScript
```

Expected: a new directory `I:\claduefuck\fuckclaudetoo-scaffold` exists with `src-tauri`, `src`, and package files.

- [ ] **Step 2: Copy scaffold files into the target project**

Run:

```powershell
Copy-Item -Path I:\claduefuck\fuckclaudetoo-scaffold\package.json -Destination I:\claduefuck\fuckclaudetoo\package.json
Copy-Item -Path I:\claduefuck\fuckclaudetoo-scaffold\index.html -Destination I:\claduefuck\fuckclaudetoo\index.html
Copy-Item -Path I:\claduefuck\fuckclaudetoo-scaffold\vite.config.ts -Destination I:\claduefuck\fuckclaudetoo\vite.config.ts
Copy-Item -Path I:\claduefuck\fuckclaudetoo-scaffold\tsconfig.json -Destination I:\claduefuck\fuckclaudetoo\tsconfig.json
Copy-Item -Path I:\claduefuck\fuckclaudetoo-scaffold\src -Destination I:\claduefuck\fuckclaudetoo\src -Recurse
Copy-Item -Path I:\claduefuck\fuckclaudetoo-scaffold\src-tauri -Destination I:\claduefuck\fuckclaudetoo\src-tauri -Recurse
```

Expected: target project has app files and still has `docs/`.

- [ ] **Step 3: Remove the temporary scaffold**

Before deleting, verify the path is exactly the temporary sibling:

```powershell
Resolve-Path I:\claduefuck\fuckclaudetoo-scaffold
```

Expected output contains:

```text
I:\claduefuck\fuckclaudetoo-scaffold
```

Then run:

```powershell
Remove-Item -LiteralPath I:\claduefuck\fuckclaudetoo-scaffold -Recurse -Force
```

Expected: temporary scaffold is removed.

- [ ] **Step 4: Normalize package metadata**

Modify `package.json` so it has these values and scripts:

```json
{
  "name": "fuckclaudetoo",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview",
    "tauri": "tauri",
    "tauri:dev": "tauri dev",
    "tauri:build": "tauri build",
    "test": "vitest"
  }
}
```

Keep scaffold-generated dependencies, but add test dependencies in Task 7.

- [ ] **Step 5: Add Rust dependencies**

Modify `src-tauri/Cargo.toml`. Preserve scaffold metadata, and add dependencies:

```toml
[dependencies]
tauri = { version = "2", features = [] }
tauri-plugin-opener = "2"
serde = { version = "1", features = ["derive"] }
serde_json = "1"
winreg = "0.52"
thiserror = "2"
```

If the scaffold already includes some of these dependencies, merge instead of duplicating.

- [ ] **Step 6: Install dependencies**

Run:

```powershell
Set-Location I:\claduefuck\fuckclaudetoo
pnpm install
```

Expected: `node_modules` and `pnpm-lock.yaml` exist.

- [ ] **Step 7: Checkpoint**

Run:

```powershell
git status --short
```

Expected: files are untracked or modified. Do not commit under current user Git rules.

---

### Task 2: Define Shared Font Types And Text Export

**Files:**
- Create: `src/features/fonts/types.ts`
- Create: `src/features/fonts/fontListText.ts`
- Create: `src/features/fonts/fontListText.test.ts`

- [ ] **Step 1: Create TypeScript font types**

Create `src/features/fonts/types.ts`:

```ts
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
```

- [ ] **Step 2: Write text export tests first**

Create `src/features/fonts/fontListText.test.ts`:

```ts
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
```

- [ ] **Step 3: Run the failing test**

Run:

```powershell
Set-Location I:\claduefuck\fuckclaudetoo
pnpm test -- --run src/features/fonts/fontListText.test.ts
```

Expected: FAIL because `fontListText.ts` does not exist.

- [ ] **Step 4: Implement text export**

Create `src/features/fonts/fontListText.ts`:

```ts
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
```

- [ ] **Step 5: Run the test again**

Run:

```powershell
pnpm test -- --run src/features/fonts/fontListText.test.ts
```

Expected: PASS.

---

### Task 3: Implement Pure Rust Font Classification

**Files:**
- Create: `src-tauri/src/font_rules.rs`
- Modify: `src-tauri/src/main.rs`

- [ ] **Step 1: Write Rust classification tests first**

Create `src-tauri/src/font_rules.rs` with tests and stubs:

```rust
use serde::Serialize;
use std::path::Path;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum FontMatchLevel {
    None,
    Regional,
    Vendor,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum FontSourceKind {
    Windows,
    User,
    Office,
    Wps,
    Adobe,
    App,
    Unknown,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FontClassification {
    pub source_kind: FontSourceKind,
    pub source_label: String,
    pub match_level: FontMatchLevel,
    pub matched_terms: Vec<String>,
    pub is_system_protected_likely: bool,
}

pub fn classify_font(display_name: &str, file_path: Option<&Path>) -> FontClassification {
    let _ = display_name;
    let _ = file_path;
    FontClassification {
        source_kind: FontSourceKind::Unknown,
        source_label: "未知来源".to_string(),
        match_level: FontMatchLevel::None,
        matched_terms: Vec::new(),
        is_system_protected_likely: false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::Path;

    #[test]
    fn classifies_windows_regional_font() {
        let result = classify_font(
            "Microsoft YaHei UI (TrueType)",
            Some(Path::new(r"C:\Windows\Fonts\msyh.ttc")),
        );

        assert_eq!(result.match_level, FontMatchLevel::Regional);
        assert_eq!(result.source_kind, FontSourceKind::Windows);
        assert!(result.is_system_protected_likely);
        assert!(result.matched_terms.iter().any(|term| term.contains("YaHei")));
    }

    #[test]
    fn classifies_vendor_font_from_wps_path() {
        let result = classify_font(
            "FZKai-Z03S (TrueType)",
            Some(Path::new(r"C:\Program Files\Kingsoft\WPS Office\fonts\FZKai-Z03S.ttf")),
        );

        assert_eq!(result.match_level, FontMatchLevel::Vendor);
        assert_eq!(result.source_kind, FontSourceKind::Wps);
        assert!(!result.is_system_protected_likely);
        assert!(result.matched_terms.iter().any(|term| term.contains("FZKai")));
    }

    #[test]
    fn leaves_neutral_font_unmatched() {
        let result = classify_font(
            "Inter Regular (TrueType)",
            Some(Path::new(r"C:\Users\me\AppData\Local\Microsoft\Windows\Fonts\Inter.ttf")),
        );

        assert_eq!(result.match_level, FontMatchLevel::None);
        assert_eq!(result.source_kind, FontSourceKind::User);
        assert!(result.matched_terms.is_empty());
    }
}
```

- [ ] **Step 2: Wire the module into Rust main**

Modify `src-tauri/src/main.rs` and add:

```rust
mod font_rules;
```

Keep scaffold-generated Tauri startup code.

- [ ] **Step 3: Run Rust tests to verify failure**

Run:

```powershell
Set-Location I:\claduefuck\fuckclaudetoo\src-tauri
cargo test font_rules
```

Expected: FAIL because the stub returns `None` for all fonts.

- [ ] **Step 4: Implement classification**

Replace `src-tauri/src/font_rules.rs` with:

```rust
use serde::Serialize;
use std::path::Path;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum FontMatchLevel {
    None,
    Regional,
    Vendor,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum FontSourceKind {
    Windows,
    User,
    Office,
    Wps,
    Adobe,
    App,
    Unknown,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FontClassification {
    pub source_kind: FontSourceKind,
    pub source_label: String,
    pub match_level: FontMatchLevel,
    pub matched_terms: Vec<String>,
    pub is_system_protected_likely: bool,
}

const REGIONAL_TERMS: &[&str] = &[
    "YaHei",
    "JhengHei",
    "SimSun",
    "NSimSun",
    "SimHei",
    "KaiTi",
    "FangSong",
    "DengXian",
    "PingFang",
    "Songti",
    "Heiti",
    "Source Han",
    "Noto Sans CJK",
    "Noto Serif CJK",
    "PMingLiU",
    "MingLiU",
    "DFKai",
    "WenQuanYi",
];

const VENDOR_TERMS: &[&str] = &[
    "MiSans",
    "MIUI",
    "HarmonyOS",
    "HONOR Sans",
    "OPPO Sans",
    "vivo Sans",
    "Alibaba",
    "DingTalk",
    "Douyin",
    "HYQiHei",
    "FZShuSong",
    "FZKai",
    "FZHei",
    "FZFangSong",
];

fn contains_term(haystack: &str, term: &str) -> bool {
    haystack.to_lowercase().contains(&term.to_lowercase())
}

fn matched_terms(display_name: &str, terms: &[&str]) -> Vec<String> {
    terms
        .iter()
        .filter(|term| contains_term(display_name, term))
        .map(|term| (*term).to_string())
        .collect()
}

fn classify_source(file_path: Option<&Path>) -> (FontSourceKind, String, bool) {
    let Some(path) = file_path else {
        return (FontSourceKind::Unknown, "未知来源".to_string(), false);
    };

    let normalized = path.to_string_lossy().replace('/', "\\").to_lowercase();

    if normalized.contains("\\windows\\fonts\\") {
        return (FontSourceKind::Windows, "Windows 字体目录".to_string(), true);
    }
    if normalized.contains("\\microsoft\\windows\\fonts\\") {
        return (FontSourceKind::User, "用户字体目录".to_string(), false);
    }
    if normalized.contains("wps office") || normalized.contains("\\kingsoft\\") {
        return (FontSourceKind::Wps, "WPS / Kingsoft 目录".to_string(), false);
    }
    if normalized.contains("microsoft office") || normalized.contains("\\office") {
        return (FontSourceKind::Office, "Microsoft Office 目录".to_string(), false);
    }
    if normalized.contains("\\adobe\\") {
        return (FontSourceKind::Adobe, "Adobe 目录".to_string(), false);
    }
    if normalized.contains("\\program files\\") || normalized.contains("\\program files (x86)\\") {
        return (FontSourceKind::App, "应用程序目录".to_string(), false);
    }

    (FontSourceKind::Unknown, "未知来源".to_string(), false)
}

pub fn classify_font(display_name: &str, file_path: Option<&Path>) -> FontClassification {
    let vendor_matches = matched_terms(display_name, VENDOR_TERMS);
    let regional_matches = matched_terms(display_name, REGIONAL_TERMS);
    let (source_kind, source_label, is_system_protected_likely) = classify_source(file_path);

    if !vendor_matches.is_empty() {
        return FontClassification {
            source_kind,
            source_label,
            match_level: FontMatchLevel::Vendor,
            matched_terms: vendor_matches,
            is_system_protected_likely,
        };
    }

    if !regional_matches.is_empty() {
        return FontClassification {
            source_kind,
            source_label,
            match_level: FontMatchLevel::Regional,
            matched_terms: regional_matches,
            is_system_protected_likely,
        };
    }

    FontClassification {
        source_kind,
        source_label,
        match_level: FontMatchLevel::None,
        matched_terms: Vec::new(),
        is_system_protected_likely,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::Path;

    #[test]
    fn classifies_windows_regional_font() {
        let result = classify_font(
            "Microsoft YaHei UI (TrueType)",
            Some(Path::new(r"C:\Windows\Fonts\msyh.ttc")),
        );

        assert_eq!(result.match_level, FontMatchLevel::Regional);
        assert_eq!(result.source_kind, FontSourceKind::Windows);
        assert!(result.is_system_protected_likely);
        assert!(result.matched_terms.iter().any(|term| term.contains("YaHei")));
    }

    #[test]
    fn classifies_vendor_font_from_wps_path() {
        let result = classify_font(
            "FZKai-Z03S (TrueType)",
            Some(Path::new(r"C:\Program Files\Kingsoft\WPS Office\fonts\FZKai-Z03S.ttf")),
        );

        assert_eq!(result.match_level, FontMatchLevel::Vendor);
        assert_eq!(result.source_kind, FontSourceKind::Wps);
        assert!(!result.is_system_protected_likely);
        assert!(result.matched_terms.iter().any(|term| term.contains("FZKai")));
    }

    #[test]
    fn leaves_neutral_font_unmatched() {
        let result = classify_font(
            "Inter Regular (TrueType)",
            Some(Path::new(r"C:\Users\me\AppData\Local\Microsoft\Windows\Fonts\Inter.ttf")),
        );

        assert_eq!(result.match_level, FontMatchLevel::None);
        assert_eq!(result.source_kind, FontSourceKind::User);
        assert!(result.matched_terms.is_empty());
    }
}
```

- [ ] **Step 5: Run Rust tests again**

Run:

```powershell
cargo test font_rules
```

Expected: PASS.

---

### Task 4: Implement Windows Font Inventory Command

**Files:**
- Create: `src-tauri/src/font_inventory.rs`
- Modify: `src-tauri/src/main.rs`

- [ ] **Step 1: Add command module stub**

Create `src-tauri/src/font_inventory.rs`:

```rust
use crate::font_rules::{classify_font, FontMatchLevel, FontSourceKind};
use serde::Serialize;
use std::collections::HashMap;
use std::env;
use std::path::{Path, PathBuf};
use winreg::enums::*;
use winreg::RegKey;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FontRecord {
    pub id: String,
    pub display_name: String,
    pub registry_name: Option<String>,
    pub file_path: Option<String>,
    pub source_kind: FontSourceKind,
    pub source_label: String,
    pub match_level: FontMatchLevel,
    pub matched_terms: Vec<String>,
    pub is_system_protected_likely: bool,
}

#[derive(Debug, Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct FontScanSummary {
    pub total: usize,
    pub matched: usize,
    pub vendor_matched: usize,
    pub regional_matched: usize,
    pub system_protected: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FontScanResult {
    pub scanned_at: String,
    pub summary: FontScanSummary,
    pub fonts: Vec<FontRecord>,
    pub warnings: Vec<String>,
}

#[tauri::command]
pub fn scan_fonts() -> Result<FontScanResult, String> {
    scan_fonts_impl().map_err(|err| err.to_string())
}

fn scan_fonts_impl() -> Result<FontScanResult, Box<dyn std::error::Error>> {
    let mut warnings = Vec::new();
    let entries = collect_registry_fonts(&mut warnings);
    let mut fonts: Vec<FontRecord> = entries
        .into_iter()
        .map(|(registry_name, path)| build_record(Some(registry_name), path))
        .collect();

    add_user_font_files(&mut fonts, &mut warnings);
    fonts.sort_by(|a, b| a.display_name.to_lowercase().cmp(&b.display_name.to_lowercase()));
    let summary = summarize(&fonts);

    Ok(FontScanResult {
        scanned_at: now_iso_string(),
        summary,
        fonts,
        warnings,
    })
}

fn now_iso_string() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let seconds = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or_default();
    format!("unix:{seconds}")
}

fn collect_registry_fonts(warnings: &mut Vec<String>) -> HashMap<String, Option<PathBuf>> {
    let mut out = HashMap::new();
    read_font_key(HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts", &mut out, warnings);
    read_font_key(HKEY_CURRENT_USER, r"Software\Microsoft\Windows NT\CurrentVersion\Fonts", &mut out, warnings);
    out
}

fn read_font_key(
    hive: winreg::enums::HKEY,
    key_path: &str,
    out: &mut HashMap<String, Option<PathBuf>>,
    warnings: &mut Vec<String>,
) {
    let root = RegKey::predef(hive);
    let Ok(key) = root.open_subkey(key_path) else {
        warnings.push(format!("无法读取注册表字体键: {key_path}"));
        return;
    };

    for item in key.enum_values() {
        match item {
            Ok((name, _)) => {
                let value = key.get_value::<String, _>(&name).ok();
                let path = value.as_deref().and_then(resolve_font_path);
                out.insert(name, path);
            }
            Err(err) => warnings.push(format!("读取字体注册表值失败: {err}")),
        }
    }
}

fn resolve_font_path(raw: &str) -> Option<PathBuf> {
    if raw.trim().is_empty() {
        return None;
    }

    let raw_path = PathBuf::from(raw);
    if raw_path.is_absolute() {
        return Some(raw_path);
    }

    let windir = env::var("WINDIR").unwrap_or_else(|_| "C:\\Windows".to_string());
    Some(Path::new(&windir).join("Fonts").join(raw))
}

fn display_name_from_registry(registry_name: &str) -> String {
    registry_name
        .replace("(TrueType)", "")
        .replace("(OpenType)", "")
        .replace("(True Type)", "")
        .trim()
        .to_string()
}

fn build_record(registry_name: Option<String>, file_path: Option<PathBuf>) -> FontRecord {
    let display_name = registry_name
        .as_deref()
        .map(display_name_from_registry)
        .or_else(|| {
            file_path
                .as_ref()
                .and_then(|path| path.file_stem())
                .map(|stem| stem.to_string_lossy().to_string())
        })
        .unwrap_or_else(|| "Unknown font".to_string());

    let classification = classify_font(&display_name, file_path.as_deref());
    let id_source = format!("{}|{}", display_name, file_path.as_ref().map(|path| path.to_string_lossy()).unwrap_or_default());

    FontRecord {
        id: stable_id(&id_source),
        display_name,
        registry_name,
        file_path: file_path.map(|path| path.to_string_lossy().to_string()),
        source_kind: classification.source_kind,
        source_label: classification.source_label,
        match_level: classification.match_level,
        matched_terms: classification.matched_terms,
        is_system_protected_likely: classification.is_system_protected_likely,
    }
}

fn stable_id(input: &str) -> String {
    let mut hash: u64 = 1469598103934665603;
    for byte in input.as_bytes() {
        hash ^= *byte as u64;
        hash = hash.wrapping_mul(1099511628211);
    }
    format!("{hash:x}")
}

fn add_user_font_files(fonts: &mut Vec<FontRecord>, warnings: &mut Vec<String>) {
    let Some(local_app_data) = env::var_os("LOCALAPPDATA") else {
        return;
    };
    let dir = PathBuf::from(local_app_data).join("Microsoft").join("Windows").join("Fonts");
    let Ok(read_dir) = std::fs::read_dir(&dir) else {
        return;
    };

    let known_paths: std::collections::HashSet<String> = fonts
        .iter()
        .filter_map(|font| font.file_path.as_ref())
        .map(|path| path.to_lowercase())
        .collect();

    for entry in read_dir {
        match entry {
            Ok(entry) => {
                let path = entry.path();
                let ext = path.extension().map(|ext| ext.to_string_lossy().to_lowercase());
                let is_font = matches!(ext.as_deref(), Some("ttf" | "ttc" | "otf" | "fon"));
                if is_font && !known_paths.contains(&path.to_string_lossy().to_lowercase()) {
                    fonts.push(build_record(None, Some(path)));
                }
            }
            Err(err) => warnings.push(format!("读取用户字体目录失败: {err}")),
        }
    }
}

fn summarize(fonts: &[FontRecord]) -> FontScanSummary {
    let mut summary = FontScanSummary {
        total: fonts.len(),
        ..FontScanSummary::default()
    };

    for font in fonts {
        match font.match_level {
            FontMatchLevel::Vendor => {
                summary.matched += 1;
                summary.vendor_matched += 1;
            }
            FontMatchLevel::Regional => {
                summary.matched += 1;
                summary.regional_matched += 1;
            }
            FontMatchLevel::None => {}
        }
        if font.is_system_protected_likely {
            summary.system_protected += 1;
        }
    }

    summary
}
```

- [ ] **Step 2: Register the command**

Modify `src-tauri/src/main.rs`:

```rust
mod font_inventory;
mod font_rules;

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![font_inventory::scan_fonts])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

If scaffold uses `lib.rs`, register the module and command in the scaffold's generated builder location instead of duplicating a second builder.

- [ ] **Step 3: Run Rust tests**

Run:

```powershell
Set-Location I:\claduefuck\fuckclaudetoo\src-tauri
cargo test
```

Expected: PASS.

---

### Task 5: Implement Open Font Location Command

**Files:**
- Create: `src-tauri/src/path_actions.rs`
- Modify: `src-tauri/src/main.rs`

- [ ] **Step 1: Add path command tests for argument validation**

Create `src-tauri/src/path_actions.rs`:

```rust
use std::path::Path;
use std::process::Command;

pub fn validate_font_path(path: &str) -> Result<(), String> {
    if path.trim().is_empty() {
        return Err("字体路径为空".to_string());
    }
    let path = Path::new(path);
    if !path.exists() {
        return Err("字体文件不存在".to_string());
    }
    Ok(())
}

#[tauri::command]
pub fn reveal_font_file(path: String) -> Result<(), String> {
    validate_font_path(&path)?;
    Command::new("explorer.exe")
        .arg(format!("/select,{}", path))
        .spawn()
        .map_err(|err| format!("无法打开字体位置: {err}"))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_empty_path() {
        let result = validate_font_path("");
        assert_eq!(result.unwrap_err(), "字体路径为空");
    }
}
```

- [ ] **Step 2: Register the command**

Modify the Tauri builder in `src-tauri/src/main.rs`:

```rust
mod font_inventory;
mod font_rules;
mod path_actions;

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            font_inventory::scan_fonts,
            path_actions::reveal_font_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

If the scaffold uses `lib.rs`, register there.

- [ ] **Step 3: Run Rust tests**

Run:

```powershell
Set-Location I:\claduefuck\fuckclaudetoo\src-tauri
cargo test
```

Expected: PASS.

---

### Task 6: Build The Font Inventory UI

**Files:**
- Modify: `src/App.tsx`
- Create: `src/styles.css`
- Create: `src/features/fonts/FontInventoryPage.tsx`

- [ ] **Step 1: Implement the UI component**

Create `src/features/fonts/FontInventoryPage.tsx`:

```tsx
import { invoke } from "@tauri-apps/api/core";
import { useMemo, useState } from "react";
import { buildFontListText } from "./fontListText";
import type { FontRecord, FontScanResult } from "./types";

type FilterMode = "matched" | "all" | "vendor" | "regional";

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

export function FontInventoryPage() {
  const [result, setResult] = useState<FontScanResult | null>(null);
  const [filter, setFilter] = useState<FilterMode>("matched");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>("");

  async function scan() {
    setBusy(true);
    setMessage("");
    try {
      const next = await invoke<FontScanResult>("scan_fonts");
      setResult(next);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  async function reveal(font: FontRecord) {
    if (!font.filePath) {
      setMessage("该字体没有可打开的文件路径");
      return;
    }
    try {
      await invoke("reveal_font_file", { path: font.filePath });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }

  async function copyList() {
    if (!result) return;
    await navigator.clipboard.writeText(buildFontListText(result));
    setMessage("字体清单已复制");
  }

  const visibleFonts = useMemo(
    () => filterFonts(result?.fonts ?? [], filter),
    [filter, result?.fonts],
  );

  return (
    <main className="app-shell">
      <section className="hero">
        <div>
          <p className="eyebrow">Windows 桌面环境助手</p>
          <h1>字体扫描</h1>
          <p className="hero-copy">
            扫描 Windows 字体注册表和用户字体目录，标记区域字体与厂商字体，显示路径和可能来源。
          </p>
        </div>
        <button className="primary-button" type="button" onClick={scan} disabled={busy}>
          {busy ? "扫描中..." : result ? "重新扫描" : "开始扫描"}
        </button>
      </section>

      {message && <p className="notice">{message}</p>}

      {result && (
        <>
          <section className="summary-grid" aria-label="扫描摘要">
            <div className="summary-item">
              <span>总字体</span>
              <strong>{result.summary.total}</strong>
            </div>
            <div className="summary-item">
              <span>命中</span>
              <strong>{result.summary.matched}</strong>
            </div>
            <div className="summary-item">
              <span>厂商字体</span>
              <strong>{result.summary.vendorMatched}</strong>
            </div>
            <div className="summary-item">
              <span>区域字体</span>
              <strong>{result.summary.regionalMatched}</strong>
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
                  {mode === "matched" ? "命中" : mode === "vendor" ? "厂商" : mode === "regional" ? "区域" : "全部"}
                </button>
              ))}
            </div>
            <button className="secondary-button" type="button" onClick={copyList}>
              复制字体清单
            </button>
          </section>

          {result.warnings.length > 0 && (
            <section className="warning-list">
              {result.warnings.map((warning) => (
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
    </main>
  );
}
```

- [ ] **Step 2: Wire the app entry**

Modify `src/App.tsx`:

```tsx
import { FontInventoryPage } from "./features/fonts/FontInventoryPage";
import "./styles.css";

export default function App() {
  return <FontInventoryPage />;
}
```

- [ ] **Step 3: Add focused styling**

Create `src/styles.css`:

```css
:root {
  color: #202124;
  background: #f6f7f9;
  font-family:
    Inter, "Segoe UI", system-ui, -apple-system, BlinkMacSystemFont, "Microsoft YaHei", sans-serif;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
}

button {
  font: inherit;
}

.app-shell {
  width: min(1120px, calc(100vw - 40px));
  margin: 0 auto;
  padding: 32px 0;
}

.hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  padding: 24px 0;
}

.eyebrow {
  margin: 0 0 8px;
  color: #5f6368;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  font-size: 34px;
  line-height: 1.15;
}

.hero-copy {
  max-width: 680px;
  margin: 12px 0 0;
  color: #5f6368;
}

.primary-button,
.secondary-button,
.font-actions button,
.segmented button {
  border: 1px solid #c8ccd2;
  border-radius: 8px;
  background: #ffffff;
  color: #202124;
  cursor: pointer;
}

.primary-button {
  min-width: 132px;
  padding: 12px 18px;
  border-color: #1a73e8;
  background: #1a73e8;
  color: #ffffff;
  font-weight: 700;
}

.primary-button:disabled,
.font-actions button:disabled {
  cursor: default;
  opacity: 0.55;
}

.notice {
  padding: 10px 12px;
  border: 1px solid #f2c94c;
  border-radius: 8px;
  background: #fff8dd;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.summary-item {
  padding: 16px;
  border: 1px solid #dde1e7;
  border-radius: 8px;
  background: #ffffff;
}

.summary-item span {
  display: block;
  color: #5f6368;
  font-size: 13px;
}

.summary-item strong {
  display: block;
  margin-top: 8px;
  font-size: 28px;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 20px 0 12px;
}

.segmented {
  display: inline-flex;
  overflow: hidden;
  border: 1px solid #c8ccd2;
  border-radius: 8px;
  background: #ffffff;
}

.segmented button {
  border: 0;
  border-radius: 0;
  padding: 8px 14px;
}

.segmented button.is-active {
  background: #202124;
  color: #ffffff;
}

.secondary-button {
  padding: 8px 14px;
}

.warning-list {
  margin: 12px 0;
  padding: 10px 14px;
  border: 1px solid #f2c94c;
  border-radius: 8px;
  background: #fff8dd;
}

.warning-list p {
  margin: 4px 0;
}

.font-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.font-row {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 16px;
  border: 1px solid #dde1e7;
  border-radius: 8px;
  background: #ffffff;
}

.font-main {
  min-width: 0;
}

.font-row h2 {
  margin: 8px 0 4px;
  font-size: 18px;
}

.font-row p {
  margin: 4px 0;
  color: #5f6368;
}

.font-row code {
  display: block;
  max-width: 720px;
  overflow: hidden;
  color: #3c4043;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.terms {
  font-size: 13px;
}

.level,
.guard {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
}

.level--vendor {
  background: #fde7e9;
  color: #b3261e;
}

.level--regional {
  background: #fff4d6;
  color: #8a5b00;
}

.level--none {
  background: #edf2f7;
  color: #5f6368;
}

.font-actions {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
}

.guard {
  background: #e8f0fe;
  color: #174ea6;
}

.font-actions button {
  padding: 8px 12px;
}

@media (max-width: 760px) {
  .hero,
  .toolbar,
  .font-row {
    align-items: stretch;
    flex-direction: column;
  }

  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .font-actions {
    align-items: flex-start;
  }
}
```

- [ ] **Step 4: Run frontend build**

Run:

```powershell
Set-Location I:\claduefuck\fuckclaudetoo
pnpm build
```

Expected: PASS.

---

### Task 7: Add Frontend Test Dependencies And UI Smoke Test

**Files:**
- Modify: `package.json`
- Create: `src/features/fonts/FontInventoryPage.test.tsx`

- [ ] **Step 1: Install test dependencies**

Run:

```powershell
Set-Location I:\claduefuck\fuckclaudetoo
pnpm add -D vitest @testing-library/react @testing-library/jest-dom jsdom
```

Expected: dependencies added to `package.json`.

- [ ] **Step 2: Configure Vitest**

Modify `vite.config.ts` and include test config:

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    strictPort: true,
  },
  envPrefix: ["VITE_", "TAURI_"],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: [],
  },
});
```

- [ ] **Step 3: Write UI smoke test**

Create `src/features/fonts/FontInventoryPage.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FontInventoryPage } from "./FontInventoryPage";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

describe("FontInventoryPage", () => {
  it("renders the initial scan screen", () => {
    render(<FontInventoryPage />);

    expect(screen.getByRole("heading", { name: "字体扫描" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "开始扫描" })).toBeInTheDocument();
    expect(screen.getByText(/扫描 Windows 字体注册表/)).toBeInTheDocument();
  });
});
```

- [ ] **Step 4: Add Jest DOM import**

Create `src/testSetup.ts`:

```ts
import "@testing-library/jest-dom/vitest";
```

Update `vite.config.ts`:

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    strictPort: true,
  },
  envPrefix: ["VITE_", "TAURI_"],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/testSetup.ts"],
  },
});
```

- [ ] **Step 5: Run frontend tests**

Run:

```powershell
pnpm test -- --run
```

Expected: PASS for `fontListText.test.ts` and `FontInventoryPage.test.tsx`.

---

### Task 8: End-To-End Local Verification

**Files:**
- No new files.

- [ ] **Step 1: Run Rust tests**

Run:

```powershell
Set-Location I:\claduefuck\fuckclaudetoo\src-tauri
cargo test
```

Expected: PASS.

- [ ] **Step 2: Run frontend tests**

Run:

```powershell
Set-Location I:\claduefuck\fuckclaudetoo
pnpm test -- --run
```

Expected: PASS.

- [ ] **Step 3: Run frontend build**

Run:

```powershell
pnpm build
```

Expected: PASS.

- [ ] **Step 4: Run Tauri dev app**

Run:

```powershell
pnpm tauri:dev
```

Expected:

- Desktop window opens.
- "开始扫描" button is visible.
- Clicking it shows font summary cards.
- Matched fonts are marked as "厂商字体" or "区域字体".
- Each font row shows source label and path where available.
- "打开位置" opens Explorer for fonts with a path.
- "复制字体清单" copies a report containing only matched fonts.
- "重新扫描" refreshes the result.

- [ ] **Step 5: Checkpoint**

Run:

```powershell
git status --short
```

Expected: new project files are listed. Do not commit under current user Git rules.

---

## Self-Review Checklist

- Spec coverage: This plan covers the requested font-only first slice: scan, mark, path/source, open location, copy list, rescan, no delete/disable.
- Placeholder scan: No task contains TBD/TODO placeholders.
- Type consistency: Rust serde uses camelCase to match TypeScript `FontRecord` and `FontScanResult`.
- Clean-room: No implementation imports from or references source files in `I:\claduefuck\FuckClaude`.
- Scope control: System settings and UA simulation remain in design but are not implemented in this first batch.

## Execution Options

Plan complete and saved to `docs/superpowers/plans/2026-07-06-font-inventory-mvp.md`. Two execution options:

1. **Subagent-Driven (recommended)** - dispatch a fresh subagent per task, review between tasks, fast iteration.
2. **Inline Execution** - execute tasks in this session using executing-plans, batch execution with checkpoints.

Which approach?
