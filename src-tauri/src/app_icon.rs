use crate::config::get;
use log::warn;
use tauri::{AppHandle, Icon, Manager, Window};

pub const DEFAULT_ICON_STYLE: &str = "ceramic";

const ICON_ORIGINAL: &[u8] = include_bytes!("../icons/variants/original.png");
const ICON_LAYERED: &[u8] = include_bytes!("../icons/variants/layered.png");
const ICON_LIQUID_GLASS: &[u8] = include_bytes!("../icons/variants/liquid_glass.png");
const ICON_CERAMIC: &[u8] = include_bytes!("../icons/variants/ceramic.png");

fn icon_bytes_for_style(style: &str) -> &'static [u8] {
    match style {
        "original" => ICON_ORIGINAL,
        "layered" => ICON_LAYERED,
        "liquid_glass" => ICON_LIQUID_GLASS,
        "ceramic" => ICON_CERAMIC,
        _ => ICON_CERAMIC,
    }
}

fn decode_rgba_icon(bytes: &[u8]) -> Option<Icon> {
    let img = image::load_from_memory(bytes).ok()?.into_rgba8();
    let (width, height) = img.dimensions();
    Some(Icon::Rgba {
        rgba: img.into_raw(),
        width,
        height,
    })
}

pub fn current_icon_style() -> String {
    match get("app_icon_style") {
        Some(v) => v
            .as_str()
            .map(|s| s.to_string())
            .unwrap_or_else(|| DEFAULT_ICON_STYLE.to_string()),
        None => DEFAULT_ICON_STYLE.to_string(),
    }
}

/// 为单个新建窗口套用当前选中的应用图标
pub fn apply_icon_to_window(window: &Window) {
    let style = current_icon_style();
    if let Some(icon) = decode_rgba_icon(icon_bytes_for_style(&style)) {
        if let Err(e) = window.set_icon(icon) {
            warn!("Failed to set window icon ({}): {}", style, e);
        }
    }
}

/// 全局应用指定风格的应用图标（同步更新系统托盘与所有打开窗口）
pub fn apply_app_icon_internal(app_handle: &AppHandle, style: &str) {
    let bytes = icon_bytes_for_style(style);

    if let Some(tray_icon) = decode_rgba_icon(bytes) {
        if let Err(e) = app_handle.tray_handle().set_icon(tray_icon) {
            warn!("Failed to set tray icon ({}): {}", style, e);
        }
    }

    for (label, window) in app_handle.windows() {
        if label == "daemon" {
            continue;
        }
        if let Some(win_icon) = decode_rgba_icon(bytes) {
            if let Err(e) = window.set_icon(win_icon) {
                warn!("Failed to set window '{}' icon ({}): {}", label, style, e);
            }
        }
    }
}

/// 应用启动时自动恢复上次保存的图标风格
pub fn apply_saved_app_icon(app_handle: &AppHandle) {
    let style = current_icon_style();
    apply_app_icon_internal(app_handle, &style);
}

#[tauri::command]
pub fn set_app_icon(app_handle: AppHandle, style: String) {
    apply_app_icon_internal(&app_handle, &style);
}
