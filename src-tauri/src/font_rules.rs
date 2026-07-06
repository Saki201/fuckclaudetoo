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

    if normalized.contains("\\microsoft\\windows\\fonts\\") {
        return (FontSourceKind::User, "用户字体目录".to_string(), false);
    }
    if normalized.contains("\\windows\\fonts\\") {
        return (FontSourceKind::Windows, "Windows 字体目录".to_string(), true);
    }
    if normalized.contains("wps office") || normalized.contains("\\kingsoft\\") {
        return (FontSourceKind::Wps, "WPS / Kingsoft 目录".to_string(), false);
    }
    if normalized.contains("microsoft office") || normalized.contains("\\office") {
        return (
            FontSourceKind::Office,
            "Microsoft Office 目录".to_string(),
            false,
        );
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
        assert!(result
            .matched_terms
            .iter()
            .any(|term| term.contains("YaHei")));
    }

    #[test]
    fn classifies_vendor_font_from_wps_path() {
        let result = classify_font(
            "FZKai-Z03S (TrueType)",
            Some(Path::new(
                r"C:\Program Files\Kingsoft\WPS Office\fonts\FZKai-Z03S.ttf",
            )),
        );

        assert_eq!(result.match_level, FontMatchLevel::Vendor);
        assert_eq!(result.source_kind, FontSourceKind::Wps);
        assert!(!result.is_system_protected_likely);
        assert!(result
            .matched_terms
            .iter()
            .any(|term| term.contains("FZKai")));
    }

    #[test]
    fn leaves_neutral_font_unmatched() {
        let result = classify_font(
            "Inter Regular (TrueType)",
            Some(Path::new(
                r"C:\Users\me\AppData\Local\Microsoft\Windows\Fonts\Inter.ttf",
            )),
        );

        assert_eq!(result.match_level, FontMatchLevel::None);
        assert_eq!(result.source_kind, FontSourceKind::User);
        assert!(result.matched_terms.is_empty());
    }
}
