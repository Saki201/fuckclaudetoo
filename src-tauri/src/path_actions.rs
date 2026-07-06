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
