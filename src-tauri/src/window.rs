use std::fs;

use crate::config::get;
use crate::config::set;
use crate::AskPrefillWrapper;
use crate::StringWrapper;
use crate::APP;
use dirs::cache_dir;
use log::{info, warn};
use tauri::Manager;
use tauri::Monitor;
use tauri::Window;
use tauri::WindowBuilder;
#[cfg(any(target_os = "macos", target_os = "windows"))]
use window_shadows::set_shadow;

// Get daemon window instance
fn get_daemon_window() -> Window {
    let app_handle = APP.get().unwrap();
    match app_handle.get_window("daemon") {
        Some(v) => v,
        None => {
            warn!("Daemon window not found, create new daemon window!");
            WindowBuilder::new(
                app_handle,
                "daemon",
                tauri::WindowUrl::App("daemon.html".into()),
            )
            .title("Daemon")
            .additional_browser_args("--disable-web-security")
            .visible(false)
            .build()
            .unwrap()
        }
    }
}

// Get monitor where the mouse is currently located
fn get_current_monitor(x: i32, y: i32) -> Monitor {
    info!("Mouse position: {}, {}", x, y);
    let daemon_window = get_daemon_window();
    let monitors = daemon_window.available_monitors().unwrap();

    for m in monitors {
        let size = m.size();
        let position = m.position();

        if x >= position.x
            && x <= (position.x + size.width as i32)
            && y >= position.y
            && y <= (position.y + size.height as i32)
        {
            info!("Current Monitor: {:?}", m);
            return m;
        }
    }
    warn!("Current Monitor not found, using primary monitor");
    daemon_window.primary_monitor().unwrap().unwrap()
}

// Creating a window on the mouse monitor
fn build_window(label: &str, title: &str) -> (Window, bool) {
    use mouse_position::mouse_position::{Mouse, Position};

    let mouse_position = match Mouse::get_mouse_position() {
        Mouse::Position { x, y } => Position { x, y },
        Mouse::Error => {
            warn!("Mouse position not found, using (0, 0) as default");
            Position { x: 0, y: 0 }
        }
    };
    let current_monitor = get_current_monitor(mouse_position.x, mouse_position.y);
    let position = current_monitor.position();

    let app_handle = APP.get().unwrap();
    match app_handle.get_window(label) {
        Some(v) => {
            info!("Window existence: {}", label);
            v.set_focus().unwrap();
            (v, true)
        }
        None => {
            info!("Window not existence, Creating new window: {}", label);
            let mut builder = tauri::WindowBuilder::new(
                app_handle,
                label,
                tauri::WindowUrl::App("index.html".into()),
            )
            .position(position.x.into(), position.y.into())
            .additional_browser_args("--disable-web-security")
            .focused(true)
            .title(title)
            .visible(false);

            #[cfg(target_os = "macos")]
            {
                builder = builder
                    .title_bar_style(tauri::TitleBarStyle::Overlay)
                    .hidden_title(true);
            }
            #[cfg(not(target_os = "macos"))]
            {
                builder = builder.transparent(true).decorations(false);
            }
            let window = builder.build().unwrap();
            crate::app_icon::apply_icon_to_window(&window);

            if label != "screenshot" {
                #[cfg(not(target_os = "linux"))]
                set_shadow(&window, true).unwrap_or_default();
            }
            let _ = window.current_monitor();
            (window, false)
        }
    }
}

pub fn config_window() {
    let (window, _exists) = build_window("config", "Config");
    window
        .set_min_size(Some(tauri::LogicalSize::new(800, 400)))
        .unwrap();
    window.set_size(tauri::LogicalSize::new(800, 600)).unwrap();
    window.center().unwrap();
}

pub fn init_popup_window() {
    // Create the popup WebView once at startup, hidden. This avoids the
    // Chromium cold-start cost on the first selection (the "first popup is
    // slow" complaint) — the window already exists, so showing it is instant.
    // The frontend mounts (runs its on-mount handler) but stays hidden until
    // a selection emits "popup_text". Safe to create at startup: this runs on
    // the main thread.
    if APP.get().is_none() {
        return;
    }
    let app_handle = APP.get().unwrap();
    if app_handle.get_window("popup").is_some() {
        return;
    }
    let _ = popup_window(String::new());
}

fn translate_window() -> Window {
    use mouse_position::mouse_position::{Mouse, Position};
    // Mouse physical position
    let mut mouse_position = match Mouse::get_mouse_position() {
        Mouse::Position { x, y } => Position { x, y },
        Mouse::Error => {
            warn!("Mouse position not found, using (0, 0) as default");
            Position { x: 0, y: 0 }
        }
    };
    let (window, exists) = build_window("translate", "Translate");
    if exists {
        return window;
    }
    window.set_skip_taskbar(true).unwrap();
    // Get Translate Window Size
    let width = match get("translate_window_width") {
        Some(v) => v.as_i64().unwrap(),
        None => {
            set("translate_window_width", 350);
            350
        }
    };
    let height = match get("translate_window_height") {
        Some(v) => v.as_i64().unwrap(),
        None => {
            set("translate_window_height", 420);
            420
        }
    };

    let monitor = window.current_monitor().unwrap().unwrap();
    let dpi = monitor.scale_factor();

    window
        .set_size(tauri::PhysicalSize::new(
            (width as f64) * dpi,
            (height as f64) * dpi,
        ))
        .unwrap();

    let position_type = match get("translate_window_position") {
        Some(v) => v.as_str().unwrap().to_string(),
        None => "mouse".to_string(),
    };

    match position_type.as_str() {
        "mouse" => {
            // Adjust window position
            let monitor_size = monitor.size();
            let monitor_size_width = monitor_size.width as f64;
            let monitor_size_height = monitor_size.height as f64;
            let monitor_position = monitor.position();
            let monitor_position_x = monitor_position.x as f64;
            let monitor_position_y = monitor_position.y as f64;

            if mouse_position.x as f64 + width as f64 * dpi
                > monitor_position_x + monitor_size_width
            {
                mouse_position.x -= (width as f64 * dpi) as i32;
                if (mouse_position.x as f64) < monitor_position_x {
                    mouse_position.x = monitor_position_x as i32;
                }
            }
            if mouse_position.y as f64 + height as f64 * dpi
                > monitor_position_y + monitor_size_height
            {
                mouse_position.y -= (height as f64 * dpi) as i32;
                if (mouse_position.y as f64) < monitor_position_y {
                    mouse_position.y = monitor_position_y as i32;
                }
            }

            window
                .set_position(tauri::PhysicalPosition::new(
                    mouse_position.x,
                    mouse_position.y,
                ))
                .unwrap();
        }
        _ => {
            let position_x = match get("translate_window_position_x") {
                Some(v) => v.as_i64().unwrap(),
                None => 0,
            };
            let position_y = match get("translate_window_position_y") {
                Some(v) => v.as_i64().unwrap(),
                None => 0,
            };
            window
                .set_position(tauri::PhysicalPosition::new(
                    (position_x as f64) * dpi,
                    (position_y as f64) * dpi,
                ))
                .unwrap();
        }
    }

    window
}

pub fn popup_window(text: String) {
    use mouse_position::mouse_position::{Mouse, Position};

    let mut mouse_position = match Mouse::get_mouse_position() {
        Mouse::Position { x, y } => Position { x, y },
        Mouse::Error => {
            warn!("Mouse position not found for popup");
            Position { x: 0, y: 0 }
        }
    };

    let app_handle = APP.get().unwrap();
    // If popup window exists, emit text and reposition
    if let Some(window) = app_handle.get_window("popup") {
        // current_monitor() can return None for a window in an odd state
        // (e.g. just created / DPI transitions). Don't panic on it — fall
        // through and recreate the window instead.
        if let Ok(Some(monitor)) = window.current_monitor() {
            let dpi = monitor.scale_factor();
            let (w, h) = (130.0 * dpi, 40.0 * dpi);
            clamp_popup_position(&mut mouse_position, &monitor, w, h);
            let _ = window.set_position(tauri::PhysicalPosition::new(
                mouse_position.x,
                mouse_position.y,
            ));
            let _ = window.show();
            // Mark visible so the mouse-move fade logic can act immediately
            // (without waiting for the frontend's show handler round-trip).
            crate::popup::popup_mark_visible(true);
            let _ = window.emit("popup_text", text);
            return;
        }
    }

    // Create new popup window
    let current_monitor = get_current_monitor(mouse_position.x, mouse_position.y);
    let position = current_monitor.position();
    let builder = tauri::WindowBuilder::new(
        app_handle,
        "popup",
        tauri::WindowUrl::App("index.html".into()),
    )
    .position(position.x.into(), position.y.into())
    .additional_browser_args("--disable-web-security")
    .focused(false)
    .title("Popup")
    .visible(false)
    .transparent(true)
    .decorations(false)
    .always_on_top(true)
    .skip_taskbar(true);

    let window = match builder.build() {
        Ok(w) => w,
        Err(e) => {
            warn!("Failed to build popup window: {:?}", e);
            return;
        }
    };

    if let Ok(Some(monitor)) = window.current_monitor() {
        let dpi = monitor.scale_factor();
        let w = 130.0 * dpi;
        let h = 40.0 * dpi;
        let _ = window.set_size(tauri::PhysicalSize::new(w, h));

        clamp_popup_position(&mut mouse_position, &monitor, w, h);
        let _ = window.set_position(tauri::PhysicalPosition::new(
            mouse_position.x,
            mouse_position.y,
        ));

        #[cfg(not(target_os = "linux"))]
        set_shadow(&window, false).unwrap_or_default();

        let _ = window.emit("popup_text", text);
    }
}

fn clamp_popup_position(
    mouse: &mut mouse_position::mouse_position::Position,
    monitor: &tauri::Monitor,
    w: f64,
    h: f64,
) {
    let size = monitor.size();
    let pos = monitor.position();
    let max_x = pos.x + size.width as i32 - w as i32;
    let max_y = pos.y + size.height as i32 - h as i32;
    // Positional offset from the cursor, user-configurable (popup_offset_x/y)
    let ox = get("popup_offset_x").and_then(|v| v.as_i64()).unwrap_or(8) as i32;
    let oy = get("popup_offset_y").and_then(|v| v.as_i64()).unwrap_or(8) as i32;
    mouse.x += ox;
    mouse.y += oy;
    if mouse.x > max_x {
        mouse.x = max_x;
    }
    if mouse.y > max_y {
        mouse.y = max_y;
    }
}

pub fn selection_translate() {
    use selection::get_text;
    // Get Selected Text
    let text = get_text();
    if !text.trim().is_empty() {
        let app_handle = APP.get().unwrap();
        // Write into State
        let state: tauri::State<StringWrapper> = app_handle.state();
        state.0.lock().unwrap().replace_range(.., &text);
    }

    let window = translate_window();
    window.emit("new_text", text).unwrap();
}

pub fn input_translate() {
    let app_handle = APP.get().unwrap();
    // Clear State
    let state: tauri::State<StringWrapper> = app_handle.state();
    state
        .0
        .lock()
        .unwrap()
        .replace_range(.., "[INPUT_TRANSLATE]");
    let window = translate_window();
    let position_type = match get("translate_window_position") {
        Some(v) => v.as_str().unwrap().to_string(),
        None => "mouse".to_string(),
    };
    if position_type == "mouse" {
        window.center().unwrap();
    }

    window.emit("new_text", "[INPUT_TRANSLATE]").unwrap();
}

pub fn text_translate(text: String) {
    let app_handle = APP.get().unwrap();
    // Clear State
    let state: tauri::State<StringWrapper> = app_handle.state();
    state.0.lock().unwrap().replace_range(.., &text);
    let window = translate_window();
    window.emit("new_text", text).unwrap();
}

pub fn ask_window() {
    ask_window_with_text(None);
}

pub fn ask_window_with_text(prefill: Option<String>) {
    // AI Q&A: a standalone window (label "ask") rather than a mode of the
    // translate window. It shares none of the translate UI state -- no
    // language pair, no service cards -- so reusing "translate" would mean
    // bolting a third mode onto an already tri-modal page. The conversation
    // itself lives in the config store (frontend side), not here.
    let prefill_text = prefill
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let app_handle = APP.get().unwrap();
    let (window, exists) = build_window("ask", "Ask AI");
    window.set_skip_taskbar(true).unwrap();

    if exists {
        // 窗口已存在：保留当前会话并将其前置；若携带预填文本则通知前端填入输入框
        let _ = window.show();
        let _ = window.set_focus();
        if let Some(text) = prefill_text {
            let _ = window.emit("ask_prefill", text);
        } else {
            let _ = window.emit("ask_reset", ());
        }
        return;
    }

    // 窗口首次创建：先将预填文本写入状态，防止前端尚未挂载监听时错过事件
    if let Some(ref text) = prefill_text {
        let state: tauri::State<AskPrefillWrapper> = app_handle.state();
        *state.0.lock().unwrap() = text.clone();
    }

    let width = match get("ask_window_width") {
        Some(v) => v.as_i64().unwrap(),
        None => {
            set("ask_window_width", 420);
            420
        }
    };
    let height = match get("ask_window_height") {
        Some(v) => v.as_i64().unwrap(),
        None => {
            set("ask_window_height", 460);
            460
        }
    };

    let monitor = window.current_monitor().unwrap().unwrap();
    let dpi = monitor.scale_factor();
    window
        .set_size(tauri::PhysicalSize::new(
            (width as f64) * dpi,
            (height as f64) * dpi,
        ))
        .unwrap();

    // Restore where the window was left. Coordinates are stored as logical
    // pixels (the frontend divides by the scale factor), so re-apply the
    // current DPI. Only restore when the point still lands on a connected
    // monitor: a position saved on an unplugged second display would put the
    // window somewhere unreachable.
    let saved_x = get("ask_window_position_x").and_then(|v| v.as_i64());
    let saved_y = get("ask_window_position_y").and_then(|v| v.as_i64());
    let mut restored = false;
    if let (Some(x), Some(y)) = (saved_x, saved_y) {
        let px = (x as f64 * dpi) as i32;
        let py = (y as f64 * dpi) as i32;
        let target = get_current_monitor(px, py);
        let monitor_position = target.position();
        let monitor_size = target.size();
        let visible = px >= monitor_position.x
            && py >= monitor_position.y
            && px < monitor_position.x + monitor_size.width as i32
            && py < monitor_position.y + monitor_size.height as i32;
        if visible {
            restored = window
                .set_position(tauri::PhysicalPosition::new(px, py))
                .is_ok();
        }
    }
    if !restored {
        // First run (or the saved spot is gone): centre on the current monitor.
        let _ = window.center();
    }

    let _ = window.show();
}

#[tauri::command(async)]
pub fn open_ask_window(prefill: Option<String>) {
    ask_window_with_text(prefill);
}

pub fn image_translate() {

    let app_handle = APP.get().unwrap();
    let state: tauri::State<StringWrapper> = app_handle.state();
    state
        .0
        .lock()
        .unwrap()
        .replace_range(.., "[IMAGE_TRANSLATE]");
    let window = translate_window();
    window.emit("new_text", "[IMAGE_TRANSLATE]").unwrap();
}

pub fn recognize_window() {
    let (window, exists) = build_window("recognize", "Recognize");
    if exists {
        window.emit("new_image", "").unwrap();
        return;
    }
    let width = match get("recognize_window_width") {
        Some(v) => v.as_i64().unwrap(),
        None => {
            set("recognize_window_width", 800);
            800
        }
    };
    let height = match get("recognize_window_height") {
        Some(v) => v.as_i64().unwrap(),
        None => {
            set("recognize_window_height", 400);
            400
        }
    };
    let monitor = window.current_monitor().unwrap().unwrap();
    let dpi = monitor.scale_factor();
    window
        .set_size(tauri::PhysicalSize::new(
            (width as f64) * dpi,
            (height as f64) * dpi,
        ))
        .unwrap();
    window.center().unwrap();
    window.emit("new_image", "").unwrap();
}

#[cfg(not(target_os = "macos"))]
fn screenshot_window() -> Window {
    let (window, _exists) = build_window("screenshot", "Screenshot");

    window.set_skip_taskbar(true).unwrap();
    #[cfg(target_os = "macos")]
    {
        let monitor = window.current_monitor().unwrap().unwrap();
        let size = monitor.size();
        window.set_decorations(false).unwrap();
        window.set_size(*size).unwrap();
    }

    #[cfg(not(target_os = "macos"))]
    window.set_fullscreen(true).unwrap();

    window.set_always_on_top(true).unwrap();
    window
}

pub fn ocr_recognize() {
    #[cfg(target_os = "macos")]
    {
        let app_handle = APP.get().unwrap();
        let mut app_cache_dir_path = cache_dir().expect("Get Cache Dir Failed");
        app_cache_dir_path.push(&app_handle.config().tauri.bundle.identifier);
        if !app_cache_dir_path.exists() {
            // 创建目录
            fs::create_dir_all(&app_cache_dir_path).expect("Create Cache Dir Failed");
        }
        app_cache_dir_path.push("pot_screenshot_cut.png");

        let path = app_cache_dir_path.to_string_lossy().replace("\\\\?\\", "");
        println!("Screenshot path: {}", path);
        if let Ok(_output) = std::process::Command::new("/usr/sbin/screencapture")
            .arg("-i")
            .arg("-r")
            .arg(path)
            .output()
        {
            recognize_window();
        }
    }
    #[cfg(not(target_os = "macos"))]
    {
        let window = screenshot_window();
        let window_ = window.clone();
        window.listen("success", move |event| {
            recognize_window();
            window_.unlisten(event.id())
        });
    }
}
pub fn ocr_translate() {
    #[cfg(target_os = "macos")]
    {
        let app_handle = APP.get().unwrap();
        let mut app_cache_dir_path = cache_dir().expect("Get Cache Dir Failed");
        app_cache_dir_path.push(&app_handle.config().tauri.bundle.identifier);
        if !app_cache_dir_path.exists() {
            // 创建目录
            fs::create_dir_all(&app_cache_dir_path).expect("Create Cache Dir Failed");
        }
        app_cache_dir_path.push("pot_screenshot_cut.png");

        let path = app_cache_dir_path.to_string_lossy().replace("\\\\?\\", "");
        println!("Screenshot path: {}", path);
        if let Ok(_output) = std::process::Command::new("/usr/sbin/screencapture")
            .arg("-i")
            .arg("-r")
            .arg(path)
            .output()
        {
            image_translate();
            ();
        }
    }
    #[cfg(not(target_os = "macos"))]
    {
        let window = screenshot_window();
        let window_ = window.clone();
        window.listen("success", move |event| {
            image_translate();
            window_.unlisten(event.id())
        });
    }
}

#[tauri::command(async)]
pub fn updater_window() {
    let (window, _exists) = build_window("updater", "Updater");
    window
        .set_min_size(Some(tauri::LogicalSize::new(600, 400)))
        .unwrap();
    window.set_size(tauri::LogicalSize::new(600, 400)).unwrap();
    window.center().unwrap();
}

/// 启动时预创建隐藏的 M3 托盘菜单浮窗，确保右键托盘时零延迟弹出
#[cfg(target_os = "windows")]
pub fn init_tray_menu_window() {
    if APP.get().is_none() {
        return;
    }
    let app_handle = APP.get().unwrap();
    if app_handle.get_window("tray_menu").is_some() {
        return;
    }
    if let Ok(window) = tauri::WindowBuilder::new(
        app_handle,
        "tray_menu",
        tauri::WindowUrl::App("index.html".into()),
    )
    .title("Tray Menu")
    .additional_browser_args("--disable-web-security")
    .visible(false)
    .focused(false)
    .transparent(true)
    .decorations(false)
    .always_on_top(true)
    .resizable(false)
    .skip_taskbar(true)
    .build()
    {
        set_shadow(&window, true).unwrap_or_default();
    }
}

/// 在托盘右键点击位置弹出 M3 自定义托盘菜单浮窗（自动夹紧在屏幕可见区内）
#[cfg(target_os = "windows")]
pub fn show_tray_menu_window(click_pos: tauri::PhysicalPosition<f64>) {
    let app_handle = match APP.get() {
        Some(h) => h,
        None => return,
    };
    if app_handle.get_window("tray_menu").is_none() {
        init_tray_menu_window();
    }
    let window = match app_handle.get_window("tray_menu") {
        Some(w) => w,
        None => return,
    };

    let monitor = get_current_monitor(click_pos.x as i32, click_pos.y as i32);
    let dpi = monitor.scale_factor();
    let logical_w = 252.0;
    let logical_h = 522.0;
    let phys_w = (logical_w * dpi) as i32;
    let phys_h = (logical_h * dpi) as i32;

    let _ = window.set_size(tauri::PhysicalSize::new(phys_w as u32, phys_h as u32));

    let m_pos = monitor.position();
    let m_size = monitor.size();
    let margin = (8.0 * dpi) as i32;

    // 默认显示在点击点上方偏左（贴近系统托盘），若空间不足则自动夹紧到显示器内
    let mut x = click_pos.x as i32 - phys_w / 2;
    let mut y = click_pos.y as i32 - phys_h - margin;

    let min_x = m_pos.x + margin;
    let max_x = m_pos.x + m_size.width as i32 - phys_w - margin;
    let min_y = m_pos.y + margin;
    let max_y = m_pos.y + m_size.height as i32 - phys_h - margin;

    if x < min_x {
        x = min_x;
    } else if x > max_x {
        x = max_x;
    }
    if y < min_y {
        // 如果托盘在屏幕顶部导致上方放不下，则放到点击点下方
        y = (click_pos.y as i32 + margin).min(max_y).max(min_y);
    } else if y > max_y {
        y = max_y;
    }

    let _ = window.set_position(tauri::PhysicalPosition::new(x, y));
    let _ = window.show();
    let _ = window.set_focus();
    let _ = window.emit("tray_menu_open", ());
}
