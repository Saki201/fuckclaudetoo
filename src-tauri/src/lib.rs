mod font_inventory;
mod font_rules;
mod path_actions;
mod system_environment;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            font_inventory::scan_fonts,
            path_actions::reveal_font_file,
            system_environment::scan_system_environment,
            system_environment::open_system_settings_page
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
