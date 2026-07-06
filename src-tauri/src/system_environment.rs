use serde::Serialize;
use std::env;
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};
use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};
use winreg::RegKey;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ImpactLevel {
    Info,
    Low,
    Medium,
    High,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemEnvironmentItem {
    pub id: String,
    pub title: String,
    pub category: String,
    pub value: String,
    pub impact_level: ImpactLevel,
    pub reason: String,
    pub advice: String,
    pub evidence: Vec<String>,
    pub settings_key: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemEnvironmentScanResult {
    pub scanned_at: String,
    pub items: Vec<SystemEnvironmentItem>,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Default)]
struct TimezoneSnapshot {
    key_name: Option<String>,
    bias_minutes: Option<i32>,
    active_bias_minutes: Option<i32>,
}

#[derive(Debug, Clone, Default)]
struct LanguageSnapshot {
    primary_locale: Option<String>,
    preferred_languages: Vec<String>,
}

#[derive(Debug, Clone, Default)]
struct RegionSnapshot {
    locale_name: Option<String>,
    country: Option<String>,
    geo_nation: Option<String>,
}

#[derive(Debug, Clone, Default)]
struct BrowserSnapshot {
    http_prog_id: Option<String>,
    https_prog_id: Option<String>,
}

#[derive(Debug, Clone, Default)]
struct DeviceSnapshot {
    manufacturer: Option<String>,
    product_name: Option<String>,
    baseboard_manufacturer: Option<String>,
    bios_vendor: Option<String>,
}

#[tauri::command]
pub fn scan_system_environment() -> Result<SystemEnvironmentScanResult, String> {
    let mut warnings = Vec::new();
    let items = vec![
        classify_timezone(read_timezone_snapshot(&mut warnings)),
        classify_language(read_language_snapshot(&mut warnings)),
        classify_region(read_region_snapshot(&mut warnings)),
        classify_browser(read_browser_snapshot(&mut warnings)),
        classify_device(read_device_snapshot(&mut warnings)),
    ];

    Ok(SystemEnvironmentScanResult {
        scanned_at: now_iso_string(),
        items,
        warnings,
    })
}

#[tauri::command]
pub fn open_system_settings_page(settings_key: String) -> Result<(), String> {
    let uri = settings_uri_for_key(&settings_key)
        .ok_or_else(|| format!("不支持的设置页: {settings_key}"))?;
    Command::new("explorer.exe")
        .arg(uri)
        .spawn()
        .map_err(|err| format!("无法打开系统设置页: {err}"))?;
    Ok(())
}

fn classify_timezone(snapshot: TimezoneSnapshot) -> SystemEnvironmentItem {
    let key_name = snapshot
        .key_name
        .clone()
        .unwrap_or_else(|| "未知时区".to_string());
    let active_bias = snapshot.active_bias_minutes.or(snapshot.bias_minutes);
    let lower_key = key_name.to_lowercase();
    let is_china_named = lower_key.contains("china")
        || lower_key.contains("shanghai")
        || lower_key.contains("taipei")
        || lower_key.contains("hong kong");
    let is_utc8 = active_bias == Some(-480);

    let impact_level = if is_china_named {
        ImpactLevel::High
    } else if is_utc8 {
        ImpactLevel::Medium
    } else {
        ImpactLevel::Info
    };

    let reason = if is_china_named {
        format!("系统时区名称为 {key_name}，这是强环境信号。")
    } else if is_utc8 {
        "系统 UTC 偏移为 +08:00，属于中等强度的区域信号。".to_string()
    } else {
        "系统时区未命中高风险区域规则。".to_string()
    };

    SystemEnvironmentItem {
        id: "timezone".to_string(),
        title: "系统时区".to_string(),
        category: "system".to_string(),
        value: match active_bias {
            Some(minutes) => format!("{key_name} ({})", format_utc_offset(minutes)),
            None => key_name,
        },
        impact_level,
        reason,
        advice: "需要调整时，可打开 Windows 日期和时间设置；修改前建议记录当前时区。".to_string(),
        evidence: compact_evidence(vec![
            snapshot.key_name.map(|value| format!("TimeZoneKeyName: {value}")),
            snapshot
                .bias_minutes
                .map(|value| format!("Bias: {value} 分钟")),
            snapshot
                .active_bias_minutes
                .map(|value| format!("ActiveTimeBias: {value} 分钟")),
        ]),
        settings_key: Some("timezone".to_string()),
    }
}

fn classify_language(snapshot: LanguageSnapshot) -> SystemEnvironmentItem {
    let primary = snapshot
        .primary_locale
        .clone()
        .unwrap_or_else(|| "未知语言".to_string());
    let has_primary_zh = is_chinese_locale(&primary);
    let has_any_zh = snapshot
        .preferred_languages
        .iter()
        .any(|locale| is_chinese_locale(locale));

    let impact_level = if has_primary_zh {
        ImpactLevel::High
    } else if has_any_zh {
        ImpactLevel::Medium
    } else {
        ImpactLevel::Info
    };
    let reason = if has_primary_zh {
        "首选语言为中文，是强环境信号。".to_string()
    } else if has_any_zh {
        "候选语言列表包含中文，是中等强度环境信号。".to_string()
    } else {
        "语言列表未命中中文规则。".to_string()
    };

    let preferred = if snapshot.preferred_languages.is_empty() {
        "未读取到候选语言".to_string()
    } else {
        snapshot.preferred_languages.join(", ")
    };

    SystemEnvironmentItem {
        id: "language".to_string(),
        title: "系统语言".to_string(),
        category: "system".to_string(),
        value: format!("主语言: {primary}; 候选: {preferred}"),
        impact_level,
        reason,
        advice: "如需统一语言环境，可打开 Windows 语言设置检查显示语言、首选语言和输入法。".to_string(),
        evidence: compact_evidence(vec![
            snapshot
                .primary_locale
                .map(|value| format!("LocaleName: {value}")),
            (!snapshot.preferred_languages.is_empty())
                .then(|| format!("Preferred: {}", snapshot.preferred_languages.join(", "))),
        ]),
        settings_key: Some("language".to_string()),
    }
}

fn classify_region(snapshot: RegionSnapshot) -> SystemEnvironmentItem {
    let locale_name = snapshot
        .locale_name
        .clone()
        .unwrap_or_else(|| "未知区域格式".to_string());
    let country = snapshot
        .country
        .clone()
        .unwrap_or_else(|| "未知国家/地区".to_string());
    let is_china_region = is_china_region_value(&locale_name)
        || is_china_region_value(&country)
        || snapshot.geo_nation.as_deref() == Some("45");

    SystemEnvironmentItem {
        id: "region".to_string(),
        title: "区域格式".to_string(),
        category: "system".to_string(),
        value: format!("{locale_name}; {country}"),
        impact_level: if is_china_region {
            ImpactLevel::High
        } else {
            ImpactLevel::Info
        },
        reason: if is_china_region {
            "系统区域或地理位置命中中国区域规则。".to_string()
        } else {
            "系统区域未命中高风险区域规则。".to_string()
        },
        advice: "可在 Windows 区域设置中检查区域格式、国家或地区和区域格式数据。".to_string(),
        evidence: compact_evidence(vec![
            snapshot
                .locale_name
                .map(|value| format!("LocaleName: {value}")),
            snapshot.country.map(|value| format!("sCountry: {value}")),
            snapshot.geo_nation.map(|value| format!("Geo Nation: {value}")),
        ]),
        settings_key: Some("region".to_string()),
    }
}

fn classify_browser(snapshot: BrowserSnapshot) -> SystemEnvironmentItem {
    let http_name = snapshot
        .http_prog_id
        .as_deref()
        .map(browser_name_from_prog_id)
        .unwrap_or_else(|| "未知".to_string());
    let https_name = snapshot
        .https_prog_id
        .as_deref()
        .map(browser_name_from_prog_id)
        .unwrap_or_else(|| "未知".to_string());
    let has_browser = snapshot.http_prog_id.is_some() || snapshot.https_prog_id.is_some();

    SystemEnvironmentItem {
        id: "browser".to_string(),
        title: "默认浏览器".to_string(),
        category: "browser".to_string(),
        value: format!("HTTP: {http_name}; HTTPS: {https_name}"),
        impact_level: if has_browser {
            ImpactLevel::Low
        } else {
            ImpactLevel::Info
        },
        reason: if has_browser {
            "默认浏览器会影响从助手打开外部链接时的目标应用，但不代表本应用内部 WebView UA。".to_string()
        } else {
            "未读取到默认浏览器关联。".to_string()
        },
        advice: "需要调整外部链接默认打开方式时，可打开 Windows 默认应用设置。".to_string(),
        evidence: compact_evidence(vec![
            snapshot
                .http_prog_id
                .map(|value| format!("http ProgId: {value}")),
            snapshot
                .https_prog_id
                .map(|value| format!("https ProgId: {value}")),
        ]),
        settings_key: Some("browser".to_string()),
    }
}

fn classify_device(snapshot: DeviceSnapshot) -> SystemEnvironmentItem {
    let parts = compact_evidence(vec![
        snapshot.manufacturer.clone(),
        snapshot.product_name.clone(),
        snapshot.baseboard_manufacturer.clone(),
        snapshot.bios_vendor.clone(),
    ]);
    let value = if parts.is_empty() {
        "未知设备".to_string()
    } else {
        parts.join(" / ")
    };
    let has_local_oem = contains_local_oem_hint(&value);

    SystemEnvironmentItem {
        id: "device".to_string(),
        title: "设备信息".to_string(),
        category: "device".to_string(),
        value,
        impact_level: if has_local_oem {
            ImpactLevel::Medium
        } else {
            ImpactLevel::Info
        },
        reason: if has_local_oem {
            "设备厂商或型号包含区域厂商线索。".to_string()
        } else {
            "设备厂商信息未命中区域厂商规则。".to_string()
        },
        advice: "设备信息通常不建议修改；如需核对，可打开 Windows 关于页面查看设备规格。".to_string(),
        evidence: compact_evidence(vec![
            snapshot
                .manufacturer
                .map(|value| format!("SystemManufacturer: {value}")),
            snapshot
                .product_name
                .map(|value| format!("SystemProductName: {value}")),
            snapshot
                .baseboard_manufacturer
                .map(|value| format!("BaseBoardManufacturer: {value}")),
            snapshot
                .bios_vendor
                .map(|value| format!("BIOSVendor: {value}")),
        ]),
        settings_key: Some("device".to_string()),
    }
}

fn read_timezone_snapshot(warnings: &mut Vec<String>) -> TimezoneSnapshot {
    let Ok(key) = RegKey::predef(HKEY_LOCAL_MACHINE)
        .open_subkey(r"SYSTEM\CurrentControlSet\Control\TimeZoneInformation")
    else {
        warnings.push("无法读取系统时区注册表键".to_string());
        return TimezoneSnapshot::default();
    };

    TimezoneSnapshot {
        key_name: read_string_value(&key, "TimeZoneKeyName"),
        bias_minutes: read_i32_value(&key, "Bias"),
        active_bias_minutes: read_i32_value(&key, "ActiveTimeBias"),
    }
}

fn read_language_snapshot(_warnings: &mut Vec<String>) -> LanguageSnapshot {
    let locale = open_hkcu_subkey(r"Control Panel\International")
        .and_then(|key| read_string_value(&key, "LocaleName"));
    let mut preferred = Vec::new();
    if let Some(locale) = locale.clone() {
        preferred.push(locale);
    }
    for var_name in ["LANG", "LC_ALL"] {
        if let Ok(value) = env::var(var_name) {
            if !value.trim().is_empty() && !preferred.iter().any(|item| item == &value) {
                preferred.push(value);
            }
        }
    }

    LanguageSnapshot {
        primary_locale: preferred.first().cloned(),
        preferred_languages: preferred,
    }
}

fn read_region_snapshot(_warnings: &mut Vec<String>) -> RegionSnapshot {
    let intl_key = open_hkcu_subkey(r"Control Panel\International");
    let geo_key = open_hkcu_subkey(r"Control Panel\International\Geo");

    RegionSnapshot {
        locale_name: intl_key
            .as_ref()
            .and_then(|key| read_string_value(key, "LocaleName")),
        country: intl_key
            .as_ref()
            .and_then(|key| read_string_value(key, "sCountry")),
        geo_nation: geo_key
            .as_ref()
            .and_then(|key| read_string_value(key, "Nation")),
    }
}

fn read_browser_snapshot(_warnings: &mut Vec<String>) -> BrowserSnapshot {
    BrowserSnapshot {
        http_prog_id: read_user_choice_prog_id("http"),
        https_prog_id: read_user_choice_prog_id("https"),
    }
}

fn read_device_snapshot(warnings: &mut Vec<String>) -> DeviceSnapshot {
    let Ok(key) =
        RegKey::predef(HKEY_LOCAL_MACHINE).open_subkey(r"HARDWARE\DESCRIPTION\System\BIOS")
    else {
        warnings.push("无法读取设备 BIOS 注册表键".to_string());
        return DeviceSnapshot::default();
    };

    DeviceSnapshot {
        manufacturer: read_string_value(&key, "SystemManufacturer"),
        product_name: read_string_value(&key, "SystemProductName"),
        baseboard_manufacturer: read_string_value(&key, "BaseBoardManufacturer"),
        bios_vendor: read_string_value(&key, "BIOSVendor"),
    }
}

fn read_user_choice_prog_id(protocol: &str) -> Option<String> {
    let path =
        format!(r"Software\Microsoft\Windows\Shell\Associations\UrlAssociations\{protocol}\UserChoice");
    open_hkcu_subkey(&path).and_then(|key| read_string_value(&key, "ProgId"))
}

fn open_hkcu_subkey(path: &str) -> Option<RegKey> {
    RegKey::predef(HKEY_CURRENT_USER).open_subkey(path).ok()
}

fn read_string_value(key: &RegKey, value_name: &str) -> Option<String> {
    key.get_value::<String, _>(value_name)
        .ok()
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
}

fn read_i32_value(key: &RegKey, value_name: &str) -> Option<i32> {
    key.get_value::<u32, _>(value_name)
        .ok()
        .map(|value| value as i32)
}

fn settings_uri_for_key(key: &str) -> Option<String> {
    let uri = match key {
        "timezone" => "ms-settings:dateandtime",
        "language" => "ms-settings:regionlanguage",
        "region" => "ms-settings:regionformatting",
        "browser" => "ms-settings:defaultapps",
        "device" => "ms-settings:about",
        "fonts" => "ms-settings:fonts",
        _ => return None,
    };
    Some(uri.to_string())
}

fn browser_name_from_prog_id(prog_id: &str) -> String {
    let lower = prog_id.to_lowercase();
    if lower.contains("chrome") {
        "Google Chrome".to_string()
    } else if lower.contains("edge") {
        "Microsoft Edge".to_string()
    } else if lower.contains("firefox") {
        "Mozilla Firefox".to_string()
    } else if lower.contains("brave") {
        "Brave".to_string()
    } else if lower.contains("opera") {
        "Opera".to_string()
    } else {
        prog_id.to_string()
    }
}

fn is_chinese_locale(value: &str) -> bool {
    let lower = value.to_lowercase();
    lower.starts_with("zh") || lower.contains("chinese") || lower.contains("中文")
}

fn is_china_region_value(value: &str) -> bool {
    let lower = value.to_lowercase();
    lower.ends_with("-cn")
        || lower == "cn"
        || lower.contains("china")
        || lower.contains("prc")
        || lower.contains("中国")
        || lower.contains("中华人民共和国")
}

fn contains_local_oem_hint(value: &str) -> bool {
    let lower = value.to_lowercase();
    [
        "huawei",
        "honor",
        "xiaomi",
        "redmi",
        "lenovo",
        "tongfang",
        "hasee",
        "mechrevo",
        "colorful",
        "haier",
    ]
    .iter()
    .any(|term| lower.contains(term))
}

fn compact_evidence(values: Vec<Option<String>>) -> Vec<String> {
    values.into_iter().flatten().collect()
}

fn format_utc_offset(active_bias_minutes: i32) -> String {
    let offset_minutes = -active_bias_minutes;
    let sign = if offset_minutes >= 0 { '+' } else { '-' };
    let abs = offset_minutes.abs();
    format!("UTC{sign}{:02}:{:02}", abs / 60, abs % 60)
}

fn now_iso_string() -> String {
    let seconds = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or_default();
    format!("unix:{seconds}")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn timezone_with_china_key_is_high_impact() {
        let item = classify_timezone(TimezoneSnapshot {
            key_name: Some("China Standard Time".to_string()),
            bias_minutes: Some(-480),
            active_bias_minutes: Some(-480),
        });

        assert_eq!(item.impact_level, ImpactLevel::High);
        assert_eq!(item.settings_key.as_deref(), Some("timezone"));
        assert!(item.reason.contains("China Standard Time"));
    }

    #[test]
    fn primary_chinese_language_is_high_impact() {
        let item = classify_language(LanguageSnapshot {
            primary_locale: Some("zh-CN".to_string()),
            preferred_languages: vec!["zh-CN".to_string(), "en-US".to_string()],
        });

        assert_eq!(item.impact_level, ImpactLevel::High);
        assert_eq!(item.settings_key.as_deref(), Some("language"));
        assert!(item.value.contains("zh-CN"));
    }

    #[test]
    fn china_region_is_high_impact() {
        let item = classify_region(RegionSnapshot {
            locale_name: Some("zh-CN".to_string()),
            country: Some("China".to_string()),
            geo_nation: Some("45".to_string()),
        });

        assert_eq!(item.impact_level, ImpactLevel::High);
        assert_eq!(item.settings_key.as_deref(), Some("region"));
        assert!(item.reason.contains("区域"));
    }

    #[test]
    fn browser_prog_id_is_named_for_advice() {
        let item = classify_browser(BrowserSnapshot {
            http_prog_id: Some("ChromeHTML".to_string()),
            https_prog_id: Some("MSEdgeHTM".to_string()),
        });

        assert_eq!(item.impact_level, ImpactLevel::Low);
        assert!(item.value.contains("Google Chrome"));
        assert!(item.evidence.iter().any(|line| line.contains("https")));
    }

    #[test]
    fn local_oem_device_is_medium_impact() {
        let item = classify_device(DeviceSnapshot {
            manufacturer: Some("HUAWEI".to_string()),
            product_name: Some("MateBook".to_string()),
            baseboard_manufacturer: None,
            bios_vendor: None,
        });

        assert_eq!(item.impact_level, ImpactLevel::Medium);
        assert_eq!(item.settings_key.as_deref(), Some("device"));
        assert!(item.reason.contains("设备厂商"));
    }

    #[test]
    fn settings_uri_is_whitelisted() {
        assert_eq!(
            settings_uri_for_key("timezone").as_deref(),
            Some("ms-settings:dateandtime")
        );
        assert!(settings_uri_for_key("anything-else").is_none());
    }
}
