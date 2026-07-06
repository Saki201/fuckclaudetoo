use crate::font_rules::{classify_font, FontMatchLevel, FontSourceKind};
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::env;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};
use winreg::{RegKey, HKEY};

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
    fonts.sort_by(|a, b| {
        a.display_name
            .to_lowercase()
            .cmp(&b.display_name.to_lowercase())
    });

    let summary = summarize(&fonts);
    Ok(FontScanResult {
        scanned_at: now_iso_string(),
        summary,
        fonts,
        warnings,
    })
}

fn now_iso_string() -> String {
    let seconds = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or_default();
    format!("unix:{seconds}")
}

fn collect_registry_fonts(warnings: &mut Vec<String>) -> HashMap<String, Option<PathBuf>> {
    let mut out = HashMap::new();
    read_font_key(
        HKEY_LOCAL_MACHINE,
        r"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts",
        &mut out,
        warnings,
    );
    read_font_key(
        HKEY_CURRENT_USER,
        r"Software\Microsoft\Windows NT\CurrentVersion\Fonts",
        &mut out,
        warnings,
    );
    out
}

fn read_font_key(
    hive: HKEY,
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
    let id_source = format!(
        "{}|{}",
        display_name,
        file_path
            .as_ref()
            .map(|path| path.to_string_lossy())
            .unwrap_or_default()
    );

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
    let mut hash: u64 = 1_469_598_103_934_665_603;
    for byte in input.as_bytes() {
        hash ^= *byte as u64;
        hash = hash.wrapping_mul(1_099_511_628_211);
    }
    format!("{hash:x}")
}

fn add_user_font_files(fonts: &mut Vec<FontRecord>, warnings: &mut Vec<String>) {
    let Some(local_app_data) = env::var_os("LOCALAPPDATA") else {
        return;
    };
    let dir = PathBuf::from(local_app_data)
        .join("Microsoft")
        .join("Windows")
        .join("Fonts");
    let Ok(read_dir) = std::fs::read_dir(&dir) else {
        return;
    };

    let known_paths: HashSet<String> = fonts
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strips_common_registry_suffixes_from_display_name() {
        assert_eq!(
            display_name_from_registry("Microsoft YaHei UI (TrueType)"),
            "Microsoft YaHei UI"
        );
        assert_eq!(
            display_name_from_registry("Example Sans (OpenType)"),
            "Example Sans"
        );
    }

    #[test]
    fn build_record_classifies_font_and_assigns_stable_id() {
        let first = build_record(
            Some("Microsoft YaHei UI (TrueType)".to_string()),
            Some(PathBuf::from(r"C:\Windows\Fonts\msyh.ttc")),
        );
        let second = build_record(
            Some("Microsoft YaHei UI (TrueType)".to_string()),
            Some(PathBuf::from(r"C:\Windows\Fonts\msyh.ttc")),
        );

        assert_eq!(first.display_name, "Microsoft YaHei UI");
        assert_eq!(first.match_level, FontMatchLevel::Regional);
        assert_eq!(first.source_kind, FontSourceKind::Windows);
        assert_eq!(first.id, second.id);
        assert_ne!(first.id, "stub");
    }

    #[test]
    fn summarize_counts_match_levels() {
        let fonts = vec![
            build_record(
                Some("Microsoft YaHei UI (TrueType)".to_string()),
                Some(PathBuf::from(r"C:\Windows\Fonts\msyh.ttc")),
            ),
            build_record(
                Some("FZKai-Z03S (TrueType)".to_string()),
                Some(PathBuf::from(
                    r"C:\Program Files\Kingsoft\WPS Office\fonts\FZKai-Z03S.ttf",
                )),
            ),
            build_record(
                Some("Inter Regular (TrueType)".to_string()),
                Some(PathBuf::from(
                    r"C:\Users\me\AppData\Local\Microsoft\Windows\Fonts\Inter.ttf",
                )),
            ),
        ];

        let summary = summarize(&fonts);

        assert_eq!(summary.total, 3);
        assert_eq!(summary.matched, 2);
        assert_eq!(summary.regional_matched, 1);
        assert_eq!(summary.vendor_matched, 1);
        assert_eq!(summary.system_protected, 1);
    }
}
