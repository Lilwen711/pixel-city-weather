use std::{
    fs,
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, AtomicU8, Ordering},
        mpsc, Mutex, OnceLock,
    },
    time::Duration,
};
use tauri::{
    menu::{CheckMenuItem, CheckMenuItemBuilder, MenuBuilder, MenuItemBuilder, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent},
    Emitter, LogicalSize, Manager, PhysicalPosition, PhysicalSize, State, WindowEvent,
};

const CARD_ASPECT: f64 = 276.0 / 284.0;
const MIN_COMPACT_W_LOGICAL: f64 = 188.0;
const MAX_COMPACT_W_LOGICAL: f64 = 520.0;

const LAYER_NORMAL: u8 = 0;
const LAYER_TOP: u8 = 1;
const LAYER_DESKTOP: u8 = 2;

struct TrayMenuState {
    pin_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    desktop_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    autostart_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    tray: Mutex<Option<TrayIcon<tauri::Wry>>>,
}

#[derive(Debug, Clone, Copy)]
struct DragAnchor {
    token: u64,
    win_x: i32,
    win_y: i32,
    cursor_x: i32,
    cursor_y: i32,
    use_native_cursor: bool,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct SavedWindowState {
    pub x: i32,
    pub y: i32,
    pub logical_w: f64,
    pub layer: u8,
}

enum WorkerMsg {
    Settle,
    #[cfg_attr(not(windows), allow(dead_code))]
    SystemResume,
}

static COMPACT_MODE: AtomicBool = AtomicBool::new(true);
static ADJUSTING: AtomicBool = AtomicBool::new(false);
static DRAGGING: AtomicBool = AtomicBool::new(false);
static WINDOW_LAYER: AtomicU8 = AtomicU8::new(LAYER_NORMAL);
static LAST_SETTLED_SIZE: Mutex<(u32, u32)> = Mutex::new((0, 0));
static LAST_SETTLED_LOGICAL_W: Mutex<f64> = Mutex::new(0.0);
static LAST_SAVED_STATE: Mutex<Option<SavedWindowState>> = Mutex::new(None);
static DRAG_ANCHOR: Mutex<Option<DragAnchor>> = Mutex::new(None);
static WORKER_TX: OnceLock<mpsc::Sender<WorkerMsg>> = OnceLock::new();

#[cfg(windows)]
mod win32 {
    use super::*;
    use std::ffi::c_void;

    pub const WM_WINDOWPOSCHANGING: u32 = 0x0046;
    pub const WM_DISPLAYCHANGE: u32 = 0x007E;
    pub const WM_SETTINGCHANGE: u32 = 0x001A;
    pub const WM_NCDESTROY: u32 = 0x0082;
    pub const WM_SIZING: u32 = 0x0214;
    pub const WM_POWERBROADCAST: u32 = 0x0218;

    pub const PBT_APMRESUMESUSPEND: usize = 0x0007;
    pub const PBT_APMRESUMEAUTOMATIC: usize = 0x0012;

    pub const WMSZ_LEFT: usize = 1;
    pub const WMSZ_RIGHT: usize = 2;
    pub const WMSZ_TOP: usize = 3;
    pub const WMSZ_TOPLEFT: usize = 4;
    pub const WMSZ_TOPRIGHT: usize = 5;
    pub const WMSZ_BOTTOM: usize = 6;
    pub const WMSZ_BOTTOMLEFT: usize = 7;
    #[allow(dead_code)]
    pub const WMSZ_BOTTOMRIGHT: usize = 8;

    pub const GWL_EXSTYLE: i32 = -20;
    pub const GWLP_HWNDPARENT: i32 = -8;
    pub const WS_EX_TOOLWINDOW: isize = 0x0000_0080;
    pub const WS_EX_APPWINDOW: isize = 0x0004_0000;

    pub const HWND_BOTTOM: isize = 1;
    pub const HWND_NOTOPMOST: isize = -2;
    pub const SWP_NOSIZE: u32 = 0x0001;
    pub const SWP_NOMOVE: u32 = 0x0002;
    pub const SWP_NOACTIVATE: u32 = 0x0010;
    pub const SWP_FRAMECHANGED: u32 = 0x0020;
    pub const SWP_NOZORDER: u32 = 0x0004;

    pub const MONITOR_DEFAULTTONEAREST: u32 = 2;
    pub const SUBCLASS_ID: usize = 0x5057_0001;

    const HKEY_CURRENT_USER: isize = -2147483647isize; // 0x80000001
    const KEY_READ: u32 = 0x20019;
    const KEY_WRITE: u32 = 0x20006;
    const REG_SZ: u32 = 1;

    #[repr(C)]
    #[derive(Debug, Clone, Copy)]
    pub struct WinPoint {
        pub x: i32,
        pub y: i32,
    }

    #[repr(C)]
    #[derive(Debug, Clone, Copy, PartialEq, Eq)]
    pub struct WinRect {
        pub left: i32,
        pub top: i32,
        pub right: i32,
        pub bottom: i32,
    }

    #[repr(C)]
    pub struct MonitorInfo {
        pub cb_size: u32,
        pub rc_monitor: WinRect,
        pub rc_work: WinRect,
        pub dw_flags: u32,
    }

    #[repr(C)]
    pub struct WindowPos {
        pub hwnd: isize,
        pub hwnd_insert_after: isize,
        pub x: i32,
        pub y: i32,
        pub cx: i32,
        pub cy: i32,
        pub flags: u32,
    }

    type SubclassProc = unsafe extern "system" fn(
        hwnd: isize,
        u_msg: u32,
        w_param: usize,
        l_param: isize,
        u_id_subclass: usize,
        dw_ref_data: usize,
    ) -> isize;

    #[link(name = "user32")]
    extern "system" {
        pub fn GetAsyncKeyState(v_key: i32) -> i16;
        pub fn GetCursorPos(lp_point: *mut WinPoint) -> i32;
        pub fn FindWindowW(lp_class_name: *const u16, lp_window_name: *const u16) -> isize;
        pub fn GetWindowLongPtrW(hwnd: isize, n_index: i32) -> isize;
        pub fn SetWindowLongPtrW(hwnd: isize, n_index: i32, dw_new_long: isize) -> isize;
        pub fn SetWindowPos(
            hwnd: isize,
            hwnd_insert_after: isize,
            x: i32,
            y: i32,
            cx: i32,
            cy: i32,
            u_flags: u32,
        ) -> i32;
        pub fn MonitorFromRect(lprc: *const WinRect, dw_flags: u32) -> isize;
        pub fn GetMonitorInfoW(h_monitor: isize, lpmi: *mut MonitorInfo) -> i32;
        pub fn GetDpiForWindow(hwnd: isize) -> u32;
    }

    #[link(name = "comctl32")]
    extern "system" {
        pub fn SetWindowSubclass(
            hwnd: isize,
            pfn_subclass: SubclassProc,
            u_id_subclass: usize,
            dw_ref_data: usize,
        ) -> i32;
        pub fn DefSubclassProc(hwnd: isize, u_msg: u32, w_param: usize, l_param: isize) -> isize;
        pub fn RemoveWindowSubclass(
            hwnd: isize,
            pfn_subclass: SubclassProc,
            u_id_subclass: usize,
        ) -> i32;
    }

    #[link(name = "advapi32")]
    extern "system" {
        fn RegOpenKeyExW(
            h_key: isize,
            lp_sub_key: *const u16,
            ul_options: u32,
            sam_desired: u32,
            phk_result: *mut isize,
        ) -> i32;
        fn RegQueryValueExW(
            h_key: isize,
            lp_value_name: *const u16,
            lp_reserved: *const u32,
            lp_type: *mut u32,
            lp_data: *mut u8,
            lpcb_data: *mut u32,
        ) -> i32;
        fn RegSetValueExW(
            h_key: isize,
            lp_value_name: *const u16,
            reserved: u32,
            dw_type: u32,
            lp_data: *const u8,
            cb_data: u32,
        ) -> i32;
        fn RegDeleteValueW(h_key: isize, lp_value_name: *const u16) -> i32;
        fn RegCloseKey(h_key: isize) -> i32;
    }

    fn to_wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    pub fn is_primary_mouse_button_down() -> bool {
        unsafe { (GetAsyncKeyState(0x01) as u16 & 0x8000) != 0 }
    }

    pub fn get_native_cursor_pos() -> Option<(i32, i32)> {
        let mut pt = WinPoint { x: 0, y: 0 };
        if unsafe { GetCursorPos(&mut pt) } != 0 {
            Some((pt.x, pt.y))
        } else {
            None
        }
    }

    pub fn get_autostart_enabled() -> bool {
        let subkey = to_wide("Software\\Microsoft\\Windows\\CurrentVersion\\Run");
        let name = to_wide("PixelWeather");
        let mut hkey: isize = 0;
        let status = unsafe {
            RegOpenKeyExW(HKEY_CURRENT_USER, subkey.as_ptr(), 0, KEY_READ, &mut hkey)
        };
        if status != 0 || hkey == 0 {
            return false;
        }
        let mut data_type: u32 = 0;
        let mut data_len: u32 = 0;
        let q = unsafe {
            RegQueryValueExW(
                hkey,
                name.as_ptr(),
                std::ptr::null(),
                &mut data_type,
                std::ptr::null_mut(),
                &mut data_len,
            )
        };
        unsafe { RegCloseKey(hkey) };
        q == 0 && data_type == REG_SZ && data_len > 2
    }

    pub fn set_autostart_enabled(enabled: bool) -> bool {
        let subkey = to_wide("Software\\Microsoft\\Windows\\CurrentVersion\\Run");
        let name = to_wide("PixelWeather");
        let mut hkey: isize = 0;
        let status = unsafe {
            RegOpenKeyExW(HKEY_CURRENT_USER, subkey.as_ptr(), 0, KEY_WRITE, &mut hkey)
        };
        if status != 0 || hkey == 0 {
            return false;
        }
        let ok = if enabled {
            if let Ok(exe) = std::env::current_exe() {
                let value = format!("\"{}\"", exe.to_string_lossy());
                let wide = to_wide(&value);
                let byte_len = (wide.len() * std::mem::size_of::<u16>()) as u32;
                unsafe {
                    RegSetValueExW(
                        hkey,
                        name.as_ptr(),
                        0,
                        REG_SZ,
                        wide.as_ptr() as *const u8,
                        byte_len,
                    ) == 0
                }
            } else {
                false
            }
        } else {
            let res = unsafe { RegDeleteValueW(h_key_or_self(hkey), name.as_ptr()) };
            // 0 = ERROR_SUCCESS, 2 = ERROR_FILE_NOT_FOUND
            res == 0 || res == 2
        };
        unsafe { RegCloseKey(hkey) };
        ok
    }

    pub fn sync_autostart_if_enabled() {
        if get_autostart_enabled() {
            let _ = set_autostart_enabled(true);
        }
    }

    #[inline]
    fn h_key_or_self(h: isize) -> isize {
        h
    }

    pub fn apply_native_layer(hwnd: isize, layer: u8) {
        if hwnd == 0 {
            return;
        }
        unsafe {
            let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            if layer == LAYER_DESKTOP {
                let new_ex = (ex | WS_EX_TOOLWINDOW) & !WS_EX_APPWINDOW;
                if new_ex != ex {
                    SetWindowLongPtrW(hwnd, GWL_EXSTYLE, new_ex);
                }
                let progman_cls = to_wide("Progman");
                let progman = FindWindowW(progman_cls.as_ptr(), std::ptr::null());
                if progman != 0 {
                    SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, progman);
                }
                SetWindowPos(
                    hwnd,
                    HWND_BOTTOM,
                    0,
                    0,
                    0,
                    0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED,
                );
            } else {
                let new_ex = (ex & !WS_EX_TOOLWINDOW) | WS_EX_APPWINDOW;
                if new_ex != ex {
                    SetWindowLongPtrW(hwnd, GWL_EXSTYLE, new_ex);
                }
                SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, 0);
                if layer == LAYER_NORMAL {
                    SetWindowPos(
                        hwnd,
                        HWND_NOTOPMOST,
                        0,
                        0,
                        0,
                        0,
                        SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED,
                    );
                } else {
                    SetWindowPos(
                        hwnd,
                        0,
                        0,
                        0,
                        0,
                        0,
                        SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOZORDER | SWP_FRAMECHANGED,
                    );
                }
            }
        }
    }

    unsafe extern "system" fn window_subclass_proc(
        hwnd: isize,
        u_msg: u32,
        w_param: usize,
        l_param: isize,
        u_id_subclass: usize,
        _dw_ref_data: usize,
    ) -> isize {
        match u_msg {
            WM_SIZING => {
                if COMPACT_MODE.load(Ordering::SeqCst) && l_param != 0 {
                    let rect_ptr = l_param as *mut WinRect;
                    let rect = &mut *rect_ptr;
                    let hmon = MonitorFromRect(rect_ptr, MONITOR_DEFAULTTONEAREST);
                    let mut mi = MonitorInfo {
                        cb_size: std::mem::size_of::<MonitorInfo>() as u32,
                        rc_monitor: WinRect { left: 0, top: 0, right: 0, bottom: 0 },
                        rc_work: WinRect { left: 0, top: 0, right: 0, bottom: 0 },
                        dw_flags: 0,
                    };
                    let dpi = GetDpiForWindow(hwnd);
                    let sf = if dpi >= 48 { dpi as f64 / 96.0 } else { 1.0 };
                    if hmon != 0 && GetMonitorInfoW(hmon, &mut mi) != 0 {
                        let work = Rect {
                            x: mi.rc_work.left,
                            y: mi.rc_work.top,
                            w: (mi.rc_work.right - mi.rc_work.left).max(1) as u32,
                            h: (mi.rc_work.bottom - mi.rc_work.top).max(1) as u32,
                        };
                        let mut r = RectBounds {
                            left: rect.left,
                            top: rect.top,
                            right: rect.right,
                            bottom: rect.bottom,
                        };
                        enforce_aspect_sizing(w_param, &mut r, work, sf);
                        rect.left = r.left;
                        rect.top = r.top;
                        rect.right = r.right;
                        rect.bottom = r.bottom;
                        return 1;
                    }
                }
            }
            WM_WINDOWPOSCHANGING => {
                if COMPACT_MODE.load(Ordering::SeqCst)
                    && WINDOW_LAYER.load(Ordering::SeqCst) == LAYER_DESKTOP
                    && l_param != 0
                {
                    let wp = &mut *(l_param as *mut WindowPos);
                    if (wp.flags & SWP_NOZORDER) == 0 {
                        wp.hwnd_insert_after = HWND_BOTTOM;
                    }
                }
            }
            WM_DISPLAYCHANGE | WM_SETTINGCHANGE => {
                schedule_settle();
            }
            WM_POWERBROADCAST => {
                if w_param == PBT_APMRESUMEAUTOMATIC || w_param == PBT_APMRESUMESUSPEND {
                    schedule_system_resume();
                }
            }
            WM_NCDESTROY => {
                let _ = RemoveWindowSubclass(hwnd, window_subclass_proc, u_id_subclass);
            }
            _ => {}
        }
        DefSubclassProc(hwnd, u_msg, w_param, l_param)
    }

    pub fn install_subclass(hwnd: isize) {
        if hwnd != 0 {
            unsafe {
                let _ = SetWindowSubclass(hwnd, window_subclass_proc, SUBCLASS_ID, 0);
            }
        }
    }

    #[allow(dead_code)]
    fn _assert_c_void(_: *const c_void) {}
}

/// Escapes XML special characters for macOS LaunchAgent plist generation.
fn escape_xml_text(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    for ch in raw.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&apos;"),
            _ => out.push(ch),
        }
    }
    out
}

/// Builds a standard macOS LaunchAgent plist for user-level login autostart.
pub fn format_macos_launch_agent_plist(exe_path: &str) -> String {
    let escaped = escape_xml_text(exe_path);
    format!(
        concat!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n",
            "<!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">\n",
            "<plist version=\"1.0\">\n",
            "<dict>\n",
            "  <key>Label</key>\n",
            "  <string>com.pixelweather.desktop</string>\n",
            "  <key>ProgramArguments</key>\n",
            "  <array>\n",
            "    <string>{}</string>\n",
            "  </array>\n",
            "  <key>RunAtLoad</key>\n",
            "  <true/>\n",
            "  <key>ProcessType</key>\n",
            "  <string>Interactive</string>\n",
            "</dict>\n",
            "</plist>\n",
        ),
        escaped
    )
}

/// Escapes a Linux executable path for a quoted FreeDesktop Desktop Entry `Exec` field.
/// Handles spaces (via outer double quotes), reserved characters (`\`, `"`, `` ` ``, `$`), and `%` field codes.
pub fn escape_linux_desktop_exec_arg(exec_path: &str) -> String {
    let mut out = String::with_capacity(exec_path.len() + 2);
    out.push('"');
    for ch in exec_path.chars() {
        match ch {
            '\\' | '"' | '`' | '$' => {
                out.push('\\');
                out.push(ch);
            }
            '%' => out.push_str("%%"),
            _ => out.push(ch),
        }
    }
    out.push('"');
    out
}

/// Builds a standard FreeDesktop XDG Autostart .desktop entry for Linux desktop environments.
pub fn format_linux_autostart_desktop(exec_path: &str) -> String {
    let exec_quoted = escape_linux_desktop_exec_arg(exec_path);
    format!(
        concat!(
            "[Desktop Entry]\n",
            "Type=Application\n",
            "Version=1.0\n",
            "Name=Pixel Weather\n",
            "Comment=4-Ink Risograph pixel-art weather desktop widget\n",
            "Exec={}\n",
            "Terminal=false\n",
            "X-GNOME-Autostart-enabled=true\n",
        ),
        exec_quoted
    )
}

/// Returns true when an existing autostart descriptor differs from the expected content
/// (for example after moving Pixel Weather.app into /Applications or relocating an AppImage).
pub fn should_refresh_autostart_content(existing: &str, expected: &str) -> bool {
    existing.trim() != expected.trim()
}

#[cfg(not(windows))]
mod win32 {
    #[cfg(target_os = "macos")]
    use super::format_macos_launch_agent_plist;
    #[cfg(not(target_os = "macos"))]
    use super::format_linux_autostart_desktop;
    use super::should_refresh_autostart_content;
    use std::{fs, path::PathBuf};

    pub const WMSZ_LEFT: usize = 1;
    pub const WMSZ_RIGHT: usize = 2;
    pub const WMSZ_TOP: usize = 3;
    pub const WMSZ_TOPLEFT: usize = 4;
    pub const WMSZ_TOPRIGHT: usize = 5;
    pub const WMSZ_BOTTOM: usize = 6;
    pub const WMSZ_BOTTOMLEFT: usize = 7;
    #[allow(dead_code)]
    pub const WMSZ_BOTTOMRIGHT: usize = 8;

    pub fn is_primary_mouse_button_down() -> bool {
        false
    }
    pub fn get_native_cursor_pos() -> Option<(i32, i32)> {
        None
    }

    #[cfg(target_os = "macos")]
    fn autostart_file_path() -> Option<PathBuf> {
        std::env::var_os("HOME")
            .map(PathBuf::from)
            .map(|p| {
                p.join("Library")
                    .join("LaunchAgents")
                    .join("com.pixelweather.desktop.plist")
            })
    }

    #[cfg(not(target_os = "macos"))]
    fn autostart_file_path() -> Option<PathBuf> {
        let base = std::env::var_os("XDG_CONFIG_HOME")
            .filter(|v| !v.is_empty())
            .map(PathBuf::from)
            .or_else(|| {
                std::env::var_os("HOME")
                    .map(PathBuf::from)
                    .map(|p| p.join(".config"))
            })?;
        Some(base.join("autostart").join("pixel-weather.desktop"))
    }

    #[cfg(target_os = "macos")]
    fn resolve_autostart_exec() -> Option<String> {
        std::env::current_exe()
            .ok()
            .and_then(|p| p.to_str().map(|s| s.to_string()))
    }

    #[cfg(not(target_os = "macos"))]
    fn resolve_autostart_exec() -> Option<String> {
        // Prefer $APPIMAGE on Linux so AppImage autostart survives mount-point cleanup across reboots.
        if let Some(appimage) = std::env::var_os("APPIMAGE").filter(|v| !v.is_empty()) {
            if let Some(s) = appimage.to_str() {
                return Some(s.to_string());
            }
        }
        std::env::current_exe()
            .ok()
            .and_then(|p| p.to_str().map(|s| s.to_string()))
    }

    pub fn get_autostart_enabled() -> bool {
        autostart_file_path().map(|p| p.exists()).unwrap_or(false)
    }

    pub fn set_autostart_enabled(enabled: bool) -> bool {
        let Some(path) = autostart_file_path() else {
            return false;
        };
        if !enabled {
            return match fs::remove_file(&path) {
                Ok(()) => true,
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => true,
                Err(_) => false,
            };
        }
        let Some(exe) = resolve_autostart_exec() else {
            return false;
        };
        if let Some(parent) = path.parent() {
            if fs::create_dir_all(parent).is_err() {
                return false;
            }
        }
        #[cfg(target_os = "macos")]
        let content = format_macos_launch_agent_plist(&exe);
        #[cfg(not(target_os = "macos"))]
        let content = format_linux_autostart_desktop(&exe);

        fs::write(&path, content).is_ok()
    }

    /// If autostart is already enabled, refreshes the LaunchAgent .plist (macOS) or
    /// XDG .desktop entry (Linux) whenever the executable path has moved.
    pub fn sync_autostart_if_enabled() {
        let Some(path) = autostart_file_path() else {
            return;
        };
        if !path.exists() {
            return;
        }
        let Some(exe) = resolve_autostart_exec() else {
            return;
        };
        #[cfg(target_os = "macos")]
        let expected = format_macos_launch_agent_plist(&exe);
        #[cfg(not(target_os = "macos"))]
        let expected = format_linux_autostart_desktop(&exe);

        let existing = fs::read_to_string(&path).unwrap_or_default();
        if should_refresh_autostart_content(&existing, &expected) {
            let _ = fs::write(&path, expected);
        }
    }

    #[cfg(target_os = "macos")]
    pub fn apply_native_layer(ns_window_ptr: isize, layer: u8) {
        use std::ffi::{c_char, c_void};
        if ns_window_ptr == 0 {
            return;
        }

        // CoreGraphics / AppKit constants:
        // kCGDesktopIconWindowLevel = INT32_MIN + 20 (-2147483628) + 20 = -2147483608;
        // +1 keeps the widget interactive above desktop icons yet beneath every normal app window.
        const DESKTOP_WIDGET_LEVEL: isize = -2_147_483_607;
        const NORMAL_WINDOW_LEVEL: isize = 0;
        // NSWindowCollectionBehaviorCanJoinAllSpaces (1<<0) | Stationary (1<<4) | IgnoresCycle (1<<6)
        const DESKTOP_COLLECTION_BEHAVIOR: usize = (1 << 0) | (1 << 4) | (1 << 6);
        const DEFAULT_COLLECTION_BEHAVIOR: usize = 0;

        #[link(name = "objc")]
        extern "C" {
            fn sel_registerName(name: *const c_char) -> *mut c_void;
            fn objc_msgSend();
        }

        unsafe {
            let win = ns_window_ptr as *mut c_void;
            let send_isize: unsafe extern "C" fn(*mut c_void, *mut c_void, isize) =
                std::mem::transmute(objc_msgSend as *const ());
            let send_usize: unsafe extern "C" fn(*mut c_void, *mut c_void, usize) =
                std::mem::transmute(objc_msgSend as *const ());
            let send_ptr: unsafe extern "C" fn(*mut c_void, *mut c_void, *mut c_void) =
                std::mem::transmute(objc_msgSend as *const ());

            let sel_set_level = sel_registerName(b"setLevel:\0".as_ptr() as *const c_char);
            let sel_set_behavior =
                sel_registerName(b"setCollectionBehavior:\0".as_ptr() as *const c_char);
            let sel_order_back = sel_registerName(b"orderBack:\0".as_ptr() as *const c_char);

            if layer == super::LAYER_DESKTOP {
                send_isize(win, sel_set_level, DESKTOP_WIDGET_LEVEL);
                send_usize(win, sel_set_behavior, DESKTOP_COLLECTION_BEHAVIOR);
                send_ptr(win, sel_order_back, std::ptr::null_mut());
            } else if layer == super::LAYER_NORMAL {
                send_isize(win, sel_set_level, NORMAL_WINDOW_LEVEL);
                send_usize(win, sel_set_behavior, DEFAULT_COLLECTION_BEHAVIOR);
            } else {
                // LAYER_TOP: Tauri's set_always_on_top(true) manages floating level; only reset behavior.
                send_usize(win, sel_set_behavior, DEFAULT_COLLECTION_BEHAVIOR);
            }
        }
    }

    #[cfg(not(target_os = "macos"))]
    pub fn apply_native_layer(_hwnd: isize, _layer: u8) {}

    pub fn install_subclass(_hwnd: isize) {}
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub w: u32,
    pub h: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct RectBounds {
    pub left: i32,
    pub top: i32,
    pub right: i32,
    pub bottom: i32,
}

/// Real-time aspect-ratio lock for Win32 WM_SIZING (zero post-release snap-back twitch).
/// Keeps the opposite anchor edge pinned while clamping cleanly inside the monitor's work area.
pub fn enforce_aspect_sizing(edge: usize, r: &mut RectBounds, work: Rect, scale_factor: f64) {
    let sf = if scale_factor.is_finite() && scale_factor > 0.25 {
        scale_factor
    } else {
        1.0
    };
    let work_r = work.x + work.w as i32;
    let work_b = work.y + work.h as i32;

    let max_w_cap = (MAX_COMPACT_W_LOGICAL * sf).round() as i32;
    let max_w_work = (work.w as i32).min(((work.h as f64) * CARD_ASPECT).floor() as i32);
    let max_w = max_w_cap.min(max_w_work).max(1);
    let min_w = ((MIN_COMPACT_W_LOGICAL * sf).round() as i32).min(max_w).max(1);

    let raw_w = (r.right - r.left).max(1);
    let raw_h = (r.bottom - r.top).max(1);
    let w_from_h = ((raw_h as f64) * CARD_ASPECT).round() as i32;

    let desired_w = match edge {
        win32::WMSZ_LEFT | win32::WMSZ_RIGHT => raw_w,
        win32::WMSZ_TOP | win32::WMSZ_BOTTOM => w_from_h,
        _ => {
            if (raw_w - w_from_h).abs() <= 2 {
                raw_w
            } else {
                (raw_w + w_from_h) / 2
            }
        }
    };

    let anchor_right = matches!(
        edge,
        win32::WMSZ_LEFT | win32::WMSZ_TOPLEFT | win32::WMSZ_BOTTOMLEFT
    );
    let anchor_bottom = matches!(
        edge,
        win32::WMSZ_TOP | win32::WMSZ_TOPLEFT | win32::WMSZ_TOPRIGHT
    );

    let avail_w = if anchor_right {
        (r.right - work.x).max(min_w)
    } else {
        (work_r - r.left).max(min_w)
    };
    let avail_h = if anchor_bottom {
        (r.bottom - work.y).max(1)
    } else {
        (work_b - r.top).max(1)
    };
    let max_w_by_avail_h = ((avail_h as f64) * CARD_ASPECT).floor() as i32;
    let effective_max_w = max_w.min(avail_w).min(max_w_by_avail_h).max(min_w);

    let w = desired_w.clamp(min_w, effective_max_w);
    let h = ((w as f64) / CARD_ASPECT).round() as i32;

    if anchor_right {
        r.left = r.right - w;
    } else {
        r.right = r.left + w;
    }

    if anchor_bottom {
        r.top = r.bottom - h;
    } else {
        r.bottom = r.top + h;
    }

    // Final safety clamp inside work area preserving exact (w, h)
    if r.left < work.x {
        r.left = work.x;
        r.right = r.left + w;
    }
    if r.right > work_r {
        r.right = work_r;
        r.left = r.right - w;
    }
    if r.top < work.y {
        r.top = work.y;
        r.bottom = r.top + h;
    }
    if r.bottom > work_b {
        r.bottom = work_b;
        r.top = r.bottom - h;
    }
}

fn state_file_path() -> Option<PathBuf> {
    #[cfg(windows)]
    {
        std::env::var_os("LOCALAPPDATA")
            .map(PathBuf::from)
            .map(|p| p.join("PixelWeather").join("window-state.conf"))
    }
    #[cfg(not(windows))]
    {
        std::env::var_os("HOME")
            .map(PathBuf::from)
            .map(|p| p.join(".config").join("pixel-weather").join("window-state.conf"))
    }
}

pub fn format_window_state(st: SavedWindowState) -> String {
    format!(
        "x={}\ny={}\nlogical_w={:.2}\nlayer={}\n",
        st.x, st.y, st.logical_w, st.layer
    )
}

pub fn parse_window_state(content: &str) -> Option<SavedWindowState> {
    let mut x: Option<i32> = None;
    let mut y: Option<i32> = None;
    let mut logical_w: Option<f64> = None;
    let mut layer: u8 = LAYER_NORMAL;

    for line in content.lines() {
        let trimmed = line.trim();
        let Some((k, v)) = trimmed.split_once('=') else { continue };
        match k.trim() {
            "x" => x = v.trim().parse::<i32>().ok(),
            "y" => y = v.trim().parse::<i32>().ok(),
            "logical_w" => logical_w = v.trim().parse::<f64>().ok(),
            "layer" => {
                if let Ok(l) = v.trim().parse::<u8>() {
                    layer = if l <= LAYER_DESKTOP { l } else { LAYER_NORMAL };
                }
            }
            _ => {}
        }
    }

    let lw = logical_w?;
    if !lw.is_finite() || lw < MIN_COMPACT_W_LOGICAL * 0.8 || lw > MAX_COMPACT_W_LOGICAL * 1.2 {
        return None;
    }
    Some(SavedWindowState {
        x: x?,
        y: y?,
        logical_w: lw.clamp(MIN_COMPACT_W_LOGICAL, MAX_COMPACT_W_LOGICAL),
        layer,
    })
}

fn load_window_state() -> Option<SavedWindowState> {
    let path = state_file_path()?;
    let raw = fs::read_to_string(path).ok()?;
    parse_window_state(&raw)
}

fn save_window_state(st: SavedWindowState) {
    if let Ok(mut guard) = LAST_SAVED_STATE.lock() {
        if *guard == Some(st) {
            return;
        }
        *guard = Some(st);
    }
    let Some(path) = state_file_path() else { return };
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    let body = format_window_state(st);
    let tmp = path.with_extension("conf.tmp");
    if fs::write(&tmp, &body).is_ok() {
        if fs::rename(&tmp, &path).is_err() {
            let _ = fs::write(&path, &body);
            let _ = fs::remove_file(&tmp);
        }
    } else {
        let _ = fs::write(&path, &body);
    }
}

pub fn is_valid_persist_position(x: i32, y: i32) -> bool {
    x > -16_000 && y > -16_000 && x < 32_000 && y < 32_000
}

pub fn truncate_tooltip_utf16(tooltip: &str, max_units: usize) -> String {
    let mut out = String::new();
    let mut units = 0usize;
    for ch in tooltip.chars() {
        let len = ch.len_utf16();
        if units + len > max_units {
            break;
        }
        out.push(ch);
        units += len;
    }
    out
}

fn persist_current_window_state(win: &tauri::WebviewWindow) {
    if !COMPACT_MODE.load(Ordering::SeqCst) {
        return;
    }
    let layer = WINDOW_LAYER.load(Ordering::SeqCst);
    let minimized = win.is_minimized().unwrap_or(false);
    let visible = win.is_visible().unwrap_or(false);
    let pos_ok = win
        .outer_position()
        .ok()
        .filter(|p| is_valid_persist_position(p.x, p.y));

    if minimized || !visible || pos_ok.is_none() {
        // Never overwrite saved coordinates with minimized/hidden garbage; only update layer if we have a valid baseline
        let existing = LAST_SAVED_STATE.lock().ok().and_then(|g| *g);
        if let Some(mut st) = existing {
            if st.layer != layer {
                st.layer = layer;
                save_window_state(st);
            }
        }
        return;
    }

    let pos = pos_ok.unwrap();
    let logical_w = read_settled_logical_w();
    if logical_w < MIN_COMPACT_W_LOGICAL {
        return;
    }
    save_window_state(SavedWindowState {
        x: pos.x,
        y: pos.y,
        logical_w,
        layer,
    });
}

fn record_settled_size(w: u32, h: u32, scale_factor: Option<f64>) {
    if let Ok(mut guard) = LAST_SETTLED_SIZE.lock() {
        *guard = (w, h);
    }
    if let Some(sf) = scale_factor {
        if sf.is_finite() && sf > 0.25 && w > 0 {
            let lw = (w as f64 / sf).clamp(MIN_COMPACT_W_LOGICAL, MAX_COMPACT_W_LOGICAL);
            if let Ok(mut guard) = LAST_SETTLED_LOGICAL_W.lock() {
                *guard = lw;
            }
        }
    }
}

fn read_settled_size() -> (u32, u32) {
    LAST_SETTLED_SIZE.lock().map(|g| *g).unwrap_or((0, 0))
}

fn read_settled_logical_w() -> f64 {
    LAST_SETTLED_LOGICAL_W.lock().map(|g| *g).unwrap_or(0.0)
}

/// Computes the default first-launch physical position anchored cleanly to the bottom-right corner
/// of the monitor work area with a 20 logical-px margin.
pub fn compute_initial_bottom_right_position(
    work: Rect,
    win_w: u32,
    win_h: u32,
    scale_factor: f64,
) -> (i32, i32) {
    let sf = if scale_factor.is_finite() && scale_factor > 0.25 {
        scale_factor
    } else {
        1.0
    };
    let margin = (20.0 * sf).round() as i32;
    let raw_x = work.x + work.w as i32 - win_w as i32 - margin;
    let raw_y = work.y + work.h as i32 - win_h as i32 - margin;
    clamp_rect_to_work_area(raw_x, raw_y, win_w, win_h, work)
}

/// Computes an appropriate initial compact card size (in logical pixels) for any screen resolution & DPI.
pub fn compute_initial_compact_logical(work_w_phys: u32, work_h_phys: u32, scale_factor: f64) -> (f64, f64) {
    let sf = if scale_factor.is_finite() && scale_factor > 0.25 {
        scale_factor
    } else {
        1.0
    };
    let work_w_log = work_w_phys as f64 / sf;
    let work_h_log = work_h_phys as f64 / sf;

    let target_h = (work_h_log * 0.34).clamp(284.0, 380.0);
    let max_h_by_w = (work_w_log * 0.42) / CARD_ASPECT;
    let h = target_h
        .min(max_h_by_w)
        .min(work_h_log)
        .max((MIN_COMPACT_W_LOGICAL / CARD_ASPECT).min(work_h_log));
    let w = (h * CARD_ASPECT).round().min(work_w_log);
    (w.max(1.0), (w / CARD_ASPECT).round().min(work_h_log).max(1.0))
}

/// Preserves visual logical card width across heterogeneous DPI monitors (e.g., 100% <-> 150%).
pub fn compute_dpi_preserved_physical(
    logical_w: f64,
    work_w_phys: u32,
    work_h_phys: u32,
    new_scale: f64,
) -> (u32, u32) {
    let sf = if new_scale.is_finite() && new_scale > 0.25 {
        new_scale
    } else {
        1.0
    };
    let clamped_lw = logical_w.clamp(MIN_COMPACT_W_LOGICAL, MAX_COMPACT_W_LOGICAL);
    let max_w_by_work = work_w_phys.min(((work_h_phys as f64) * CARD_ASPECT).floor() as u32);
    let max_w = ((MAX_COMPACT_W_LOGICAL * sf).round() as u32).min(max_w_by_work).max(1);
    let min_w = ((MIN_COMPACT_W_LOGICAL * sf).round() as u32).min(max_w).max(1);
    let w = ((clamped_lw * sf).round() as u32).clamp(min_w, max_w);
    let h = ((w as f64) / CARD_ASPECT).round() as u32;
    (w.max(1), h.min(work_h_phys.max(1)).max(1))
}

/// Computes expanded full-window logical dimensions that NEVER exceed the screen's logical work area (even at 200% DPI).
pub fn compute_expanded_logical(work_w_phys: u32, work_h_phys: u32, scale_factor: f64) -> (f64, f64) {
    let sf = if scale_factor.is_finite() && scale_factor > 0.25 {
        scale_factor
    } else {
        1.0
    };
    let work_w_log = work_w_phys as f64 / sf;
    let work_h_log = work_h_phys as f64 / sf;

    let max_w = (work_w_log - 16.0).max(320.0).min(work_w_log);
    let max_h = (work_h_log - 16.0).max(320.0).min(work_h_log);

    let min_w = 760.0_f64.min(max_w);
    let min_h = 580.0_f64.min(max_h);
    let cap_w = 1120.0_f64.min(max_w).max(min_w);
    let cap_h = 800.0_f64.min(max_h).max(min_h);

    let lw = (work_w_log * 0.78).clamp(min_w, cap_w).round();
    let lh = (work_h_log * 0.82).clamp(min_h, cap_h).round();
    (lw.min(work_w_log), lh.min(work_h_log))
}

/// Fits a physical window size tightly to the 276:284 card aspect ratio based on whichever axis the user dragged.
pub fn fit_compact_physical_size(
    cur_w: u32,
    cur_h: u32,
    prev_w: u32,
    prev_h: u32,
    work_w: u32,
    work_h: u32,
    scale_factor: f64,
) -> (u32, u32) {
    let sf = if scale_factor.is_finite() && scale_factor > 0.25 {
        scale_factor
    } else {
        1.0
    };
    let min_w_cfg = (MIN_COMPACT_W_LOGICAL * sf).round() as u32;
    let max_w_cap = (MAX_COMPACT_W_LOGICAL * sf).round() as u32;
    let max_w_by_work = work_w.min(((work_h as f64) * CARD_ASPECT).floor() as u32);
    let max_w = max_w_by_work.min(max_w_cap).max(1);
    let min_w = min_w_cfg.min(max_w).max(1);

    let w_from_h = ((cur_h as f64) * CARD_ASPECT).round() as u32;
    let chosen_w = if cur_w.abs_diff(w_from_h) <= 2 {
        cur_w
    } else if prev_w > 0 && prev_h > 0 {
        let dw = cur_w.abs_diff(prev_w);
        let dh = cur_h.abs_diff(prev_h);
        if dw > dh + 2 {
            cur_w
        } else if dh > dw + 2 {
            w_from_h
        } else {
            ((cur_w as u64 + w_from_h as u64) / 2) as u32
        }
    } else {
        cur_w.min(w_from_h)
    };

    let w = chosen_w.clamp(min_w, max_w);
    let h = ((w as f64) / CARD_ASPECT).round() as u32;
    if h > work_h && work_h > 0 {
        let clamped_w = ((work_h as f64) * CARD_ASPECT).floor().max(1.0) as u32;
        (clamped_w.min(work_w).max(1), work_h)
    } else {
        (w.max(1), h.max(1))
    }
}

/// Clamps window top-left physical position cleanly inside the target monitor's physical work area.
pub fn clamp_rect_to_work_area(pos_x: i32, pos_y: i32, win_w: u32, win_h: u32, work: Rect) -> (i32, i32) {
    let min_x = work.x;
    let min_y = work.y;
    let max_x = (work.x + work.w as i32 - win_w as i32).max(min_x);
    let max_y = (work.y + work.h as i32 - win_h as i32).max(min_y);
    (pos_x.clamp(min_x, max_x), pos_y.clamp(min_y, max_y))
}

/// Picks the monitor with the largest overlap area with the window; falls back to nearest center distance.
pub fn pick_best_work_area(pos_x: i32, pos_y: i32, win_w: u32, win_h: u32, areas: &[Rect]) -> Option<Rect> {
    if areas.is_empty() {
        return None;
    }
    let wx1 = pos_x as i64;
    let wy1 = pos_y as i64;
    let wx2 = wx1 + win_w as i64;
    let wy2 = wy1 + win_h as i64;

    let mut best_overlap = 0i64;
    let mut best_rect: Option<Rect> = None;
    for &area in areas {
        let ax1 = area.x as i64;
        let ay1 = area.y as i64;
        let ax2 = ax1 + area.w as i64;
        let ay2 = ay1 + area.h as i64;
        let ox = (wx2.min(ax2) - wx1.max(ax1)).max(0);
        let oy = (wy2.min(ay2) - wy1.max(ay1)).max(0);
        let overlap = ox * oy;
        if overlap > best_overlap {
            best_overlap = overlap;
            best_rect = Some(area);
        }
    }
    if best_rect.is_some() {
        return best_rect;
    }

    let cx = pos_x as f64 + win_w as f64 * 0.5;
    let cy = pos_y as f64 + win_h as f64 * 0.5;
    let mut best = areas[0];
    let mut best_dist2 = f64::INFINITY;
    for &area in areas {
        let nx = cx.clamp(area.x as f64, (area.x + area.w as i32) as f64);
        let ny = cy.clamp(area.y as f64, (area.y + area.h as i32) as f64);
        let dx = cx - nx;
        let dy = cy - ny;
        let d2 = dx * dx + dy * dy;
        if d2 < best_dist2 {
            best_dist2 = d2;
            best = area;
        }
    }
    Some(best)
}

/// Live-drag clamping across multi-monitor seams (including staggered / unequal-width setups):
/// builds valid corridor rectangles across genuinely contiguous monitor pairs so all 4 window
/// corners always stay inside real monitor work areas with zero dead-zone overhang or wall-jumps.
pub fn clamp_drag_across_monitors(
    x: i32,
    y: i32,
    win_w: u32,
    win_h: u32,
    areas: &[Rect],
) -> (i32, i32) {
    if areas.is_empty() {
        return (x, y);
    }
    if areas.len() == 1 {
        return clamp_rect_to_work_area(x, y, win_w, win_h, areas[0]);
    }

    const SEAM_TOL: i32 = 2;
    let mut valid_rects: Vec<Rect> = areas.to_vec();

    for i in 0..areas.len() {
        let a = areas[i];
        let ax2 = a.x + a.w as i32;
        let ay2 = a.y + a.h as i32;
        for j in (i + 1)..areas.len() {
            let b = areas[j];
            let bx2 = b.x + b.w as i32;
            let by2 = b.y + b.h as i32;

            if (ax2 - b.x).abs() <= SEAM_TOL || (bx2 - a.x).abs() <= SEAM_TOL {
                let ov_y1 = a.y.max(b.y);
                let ov_y2 = ay2.min(by2);
                if ov_y2 - ov_y1 >= win_h as i32 {
                    let left = a.x.min(b.x);
                    let right = ax2.max(bx2);
                    valid_rects.push(Rect {
                        x: left,
                        y: ov_y1,
                        w: (right - left) as u32,
                        h: (ov_y2 - ov_y1) as u32,
                    });
                }
            }

            if (ay2 - b.y).abs() <= SEAM_TOL || (by2 - a.y).abs() <= SEAM_TOL {
                let ov_x1 = a.x.max(b.x);
                let ov_x2 = ax2.min(bx2);
                if ov_x2 - ov_x1 >= win_w as i32 {
                    let top = a.y.min(b.y);
                    let bottom = ay2.max(by2);
                    valid_rects.push(Rect {
                        x: ov_x1,
                        y: top,
                        w: (ov_x2 - ov_x1) as u32,
                        h: (bottom - top) as u32,
                    });
                }
            }
        }
    }

    let mut best_pos = clamp_rect_to_work_area(x, y, win_w, win_h, valid_rects[0]);
    let mut best_dist2 = {
        let dx = (best_pos.0 - x) as i64;
        let dy = (best_pos.1 - y) as i64;
        dx * dx + dy * dy
    };

    for &rect in &valid_rects[1..] {
        let cand = clamp_rect_to_work_area(x, y, win_w, win_h, rect);
        let dx = (cand.0 - x) as i64;
        let dy = (cand.1 - y) as i64;
        let d2 = dx * dx + dy * dy;
        if d2 < best_dist2 {
            best_dist2 = d2;
            best_pos = cand;
            if d2 == 0 {
                break;
            }
        }
    }
    best_pos
}

fn collect_monitor_areas(win: &tauri::WebviewWindow) -> Vec<(Rect, f64)> {
    let monitors = win.available_monitors().ok().unwrap_or_default();
    if monitors.is_empty() {
        return win
            .current_monitor()
            .ok()
            .flatten()
            .or_else(|| win.primary_monitor().ok().flatten())
            .map(|m| {
                let wa = m.work_area();
                vec![(
                    Rect {
                        x: wa.position.x,
                        y: wa.position.y,
                        w: wa.size.width,
                        h: wa.size.height,
                    },
                    m.scale_factor(),
                )]
            })
            .unwrap_or_default();
    }
    monitors
        .iter()
        .map(|m| {
            let wa = m.work_area();
            (
                Rect {
                    x: wa.position.x,
                    y: wa.position.y,
                    w: wa.size.width,
                    h: wa.size.height,
                },
                m.scale_factor(),
            )
        })
        .collect()
}

fn find_monitor_for_window(win: &tauri::WebviewWindow) -> Option<(Rect, f64)> {
    let pos = win.outer_position().ok()?;
    let size = win.outer_size().ok()?;
    let list = collect_monitor_areas(win);
    let areas: Vec<Rect> = list.iter().map(|(r, _)| *r).collect();
    let best_area = pick_best_work_area(pos.x, pos.y, size.width, size.height, &areas)?;
    let scale = list
        .iter()
        .find(|(r, _)| *r == best_area)
        .map(|(_, s)| *s)
        .unwrap_or(1.0);
    Some((best_area, scale))
}

#[cfg(windows)]
fn get_hwnd(win: &tauri::WebviewWindow) -> isize {
    win.hwnd().map(|h| h.0 as isize).unwrap_or(0)
}

#[cfg(target_os = "macos")]
fn get_hwnd(win: &tauri::WebviewWindow) -> isize {
    win.ns_window().map(|p| p as isize).unwrap_or(0)
}

#[cfg(all(not(windows), not(target_os = "macos")))]
fn get_hwnd(_win: &tauri::WebviewWindow) -> isize {
    0
}

fn settle_window_geometry(app: &tauri::AppHandle) {
    if DRAGGING.load(Ordering::SeqCst) {
        return;
    }
    if ADJUSTING.swap(true, Ordering::SeqCst) {
        return;
    }
    if let Some(win) = app.get_webview_window("main") {
        if win.is_visible().unwrap_or(false) && !win.is_minimized().unwrap_or(false) {
            if let Some((work, scale)) = find_monitor_for_window(&win) {
                if COMPACT_MODE.load(Ordering::SeqCst) {
                    if let Ok(cur_size) = win.inner_size() {
                        let (prev_w, prev_h) = read_settled_size();
                        let (fw, fh) = fit_compact_physical_size(
                            cur_size.width,
                            cur_size.height,
                            prev_w,
                            prev_h,
                            work.w,
                            work.h,
                            scale,
                        );
                        if cur_size.width.abs_diff(fw) > 2 || cur_size.height.abs_diff(fh) > 2 {
                            let _ = win.set_size(PhysicalSize::new(fw, fh));
                            record_settled_size(fw, fh, Some(scale));
                        } else {
                            record_settled_size(cur_size.width, cur_size.height, Some(scale));
                        }
                    }
                }
                if let (Ok(pos), Ok(size)) = (win.outer_position(), win.outer_size()) {
                    let (cx, cy) = clamp_rect_to_work_area(pos.x, pos.y, size.width, size.height, work);
                    if cx != pos.x || cy != pos.y {
                        let _ = win.set_position(PhysicalPosition::new(cx, cy));
                    }
                }
                persist_current_window_state(&win);
            }
        }
    }
    ADJUSTING.store(false, Ordering::SeqCst);
}

/// Single long-lived debounce & resume worker thread — zero OS thread storms.
fn start_background_worker(app: tauri::AppHandle) {
    let (tx, rx) = mpsc::channel::<WorkerMsg>();
    if WORKER_TX.set(tx).is_err() {
        return;
    }
    std::thread::spawn(move || {
        while let Ok(first) = rx.recv() {
            match first {
                WorkerMsg::Settle => {
                    let mut pending_resume = false;
                    loop {
                        match rx.recv_timeout(Duration::from_millis(140)) {
                            Ok(WorkerMsg::Settle) => continue,
                            Ok(WorkerMsg::SystemResume) => {
                                pending_resume = true;
                                continue;
                            }
                            Err(mpsc::RecvTimeoutError::Timeout) => break,
                            Err(mpsc::RecvTimeoutError::Disconnected) => return,
                        }
                    }
                    let mut waited_ms = 0u32;
                    while (DRAGGING.load(Ordering::SeqCst) || win32::is_primary_mouse_button_down())
                        && waited_ms < 4000
                    {
                        if let Ok(msg) = rx.try_recv() {
                            if matches!(msg, WorkerMsg::SystemResume) {
                                pending_resume = true;
                            }
                            waited_ms = 0;
                            continue;
                        }
                        std::thread::sleep(Duration::from_millis(60));
                        waited_ms += 60;
                    }
                    while let Ok(msg) = rx.try_recv() {
                        if matches!(msg, WorkerMsg::SystemResume) {
                            pending_resume = true;
                        }
                    }
                    if !DRAGGING.load(Ordering::SeqCst) {
                        let app_for_main = app.clone();
                        let _ = app.run_on_main_thread(move || {
                            settle_window_geometry(&app_for_main);
                        });
                    }
                    if pending_resume {
                        dispatch_resume_event(&app);
                    }
                }
                WorkerMsg::SystemResume => {
                    // Brief pause so Wi-Fi / NIC finishes waking up before refreshing weather
                    std::thread::sleep(Duration::from_millis(1600));
                    while rx.try_recv().is_ok() {}
                    dispatch_resume_event(&app);
                }
            }
        }
    });
}

fn dispatch_resume_event(app: &tauri::AppHandle) {
    let app_for_main = app.clone();
    let _ = app.run_on_main_thread(move || {
        settle_window_geometry(&app_for_main);
        if let Some(win) = app_for_main.get_webview_window("main") {
            let _ = win.emit("desktop-system-resume", ());
        }
    });
}

fn schedule_settle() {
    if ADJUSTING.load(Ordering::SeqCst) || DRAGGING.load(Ordering::SeqCst) {
        return;
    }
    if let Some(tx) = WORKER_TX.get() {
        let _ = tx.send(WorkerMsg::Settle);
    }
}

#[cfg_attr(not(windows), allow(dead_code))]
fn schedule_system_resume() {
    if let Some(tx) = WORKER_TX.get() {
        let _ = tx.send(WorkerMsg::SystemResume);
    }
}

fn apply_layer_internal(app: &tauri::AppHandle, layer: u8) {
    let normalized = if layer <= LAYER_DESKTOP {
        #[cfg(any(windows, target_os = "macos"))]
        {
            layer
        }
        #[cfg(not(any(windows, target_os = "macos")))]
        {
            if layer == LAYER_DESKTOP {
                LAYER_NORMAL
            } else {
                layer
            }
        }
    } else {
        LAYER_NORMAL
    };
    WINDOW_LAYER.store(normalized, Ordering::SeqCst);

    if let Some(win) = app.get_webview_window("main") {
        let is_compact = COMPACT_MODE.load(Ordering::SeqCst);
        let _ = win.set_always_on_top(normalized == LAYER_TOP);
        // Only apply desktop-layer (WS_EX_TOOLWINDOW + Progman owner + HWND_BOTTOM) while in compact widget mode;
        // if toggled from tray while expanded, record preference and apply automatically upon returning to compact mode.
        let effective_native = if !is_compact && normalized == LAYER_DESKTOP {
            LAYER_NORMAL
        } else {
            normalized
        };
        win32::apply_native_layer(get_hwnd(&win), effective_native);
        if is_compact {
            persist_current_window_state(&win);
        } else if let Ok(mut guard) = LAST_SAVED_STATE.lock() {
            if let Some(mut st) = *guard {
                if st.layer != normalized {
                    st.layer = normalized;
                    *guard = None;
                    drop(guard);
                    save_window_state(st);
                }
            }
        }
        let layer_str = match normalized {
            LAYER_TOP => "top",
            LAYER_DESKTOP => "desktop",
            _ => "normal",
        };
        let _ = win.emit("desktop-layer-changed", layer_str);
        let _ = win.emit("desktop-pin-changed", normalized == LAYER_TOP);
    }

    if let Some(state) = app.try_state::<TrayMenuState>() {
        if let Ok(guard) = state.pin_item.lock() {
            if let Some(item) = guard.as_ref() {
                let _ = item.set_checked(normalized == LAYER_TOP);
            }
        }
        if let Ok(guard) = state.desktop_item.lock() {
            if let Some(item) = guard.as_ref() {
                let _ = item.set_checked(normalized == LAYER_DESKTOP);
            }
        }
    }
}

fn toggle_window_visibility(app: &tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        if win.is_visible().unwrap_or(false) && !win.is_minimized().unwrap_or(false) {
            let _ = win.hide();
            let _ = win.emit("desktop-hidden", ());
        } else {
            let _ = win.show();
            let _ = win.unminimize();
            settle_window_geometry(app);
            if COMPACT_MODE.load(Ordering::SeqCst)
                && WINDOW_LAYER.load(Ordering::SeqCst) == LAYER_DESKTOP
            {
                win32::apply_native_layer(get_hwnd(&win), LAYER_DESKTOP);
            } else {
                let _ = win.set_focus();
            }
            let _ = win.emit("desktop-shown", ());
        }
    }
}

#[tauri::command]
fn set_pin(app: tauri::AppHandle, pinned: bool) {
    apply_layer_internal(&app, if pinned { LAYER_TOP } else { LAYER_NORMAL });
}

#[tauri::command]
fn set_window_layer(app: tauri::AppHandle, layer: String) {
    let code = match layer.as_str() {
        "top" => LAYER_TOP,
        "desktop" => LAYER_DESKTOP,
        _ => LAYER_NORMAL,
    };
    apply_layer_internal(&app, code);
}

#[tauri::command]
fn get_window_layer() -> String {
    match WINDOW_LAYER.load(Ordering::SeqCst) {
        LAYER_TOP => "top".to_string(),
        LAYER_DESKTOP => "desktop".to_string(),
        _ => "normal".to_string(),
    }
}

/// Returns (is_windows, supports_desktop_layer, supports_autostart, supports_custom_drag).
#[tauri::command]
fn get_platform_capabilities() -> (bool, bool, bool, bool) {
    #[cfg(windows)]
    {
        (true, true, true, true)
    }
    #[cfg(target_os = "macos")]
    {
        (false, true, true, false)
    }
    #[cfg(all(not(windows), not(target_os = "macos")))]
    {
        (false, false, true, false)
    }
}

#[tauri::command]
fn get_autostart() -> bool {
    win32::get_autostart_enabled()
}

#[tauri::command]
fn set_autostart(app: tauri::AppHandle, state: State<TrayMenuState>, enabled: bool) -> bool {
    let ok = win32::set_autostart_enabled(enabled);
    let actual = if ok { enabled } else { win32::get_autostart_enabled() };
    if let Ok(guard) = state.autostart_item.lock() {
        if let Some(item) = guard.as_ref() {
            let _ = item.set_checked(actual);
        }
    }
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.emit("desktop-autostart-changed", actual);
    }
    actual
}

#[tauri::command]
fn update_tray_weather(state: State<TrayMenuState>, tooltip: String) {
    let safe_tip = truncate_tooltip_utf16(&tooltip, 120);
    if let Ok(guard) = state.tray.lock() {
        if let Some(tray) = guard.as_ref() {
            let _ = tray.set_tooltip(Some(safe_tip));
        }
    }
}

#[tauri::command]
fn set_compact_preset(app: tauri::AppHandle, preset: String) {
    COMPACT_MODE.store(true, Ordering::SeqCst);
    if let Some(win) = app.get_webview_window("main") {
        let width = match preset.as_str() {
            "xs" => 200.0,
            "sm" => 260.0,
            "lg" => 404.0,
            _ => 328.0,
        };
        let height = (width / CARD_ASPECT).round();
        let scale = find_monitor_for_window(&win).map(|(_, s)| s).unwrap_or(1.0);
        ADJUSTING.store(true, Ordering::SeqCst);
        let _ = win.set_maximizable(false);
        let _ = win.set_size(LogicalSize::new(width, height));
        if let Ok(sz) = win.inner_size() {
            record_settled_size(sz.width, sz.height, Some(scale));
        }
        ADJUSTING.store(false, Ordering::SeqCst);
        settle_window_geometry(&app);
        let _ = win.show();
        if WINDOW_LAYER.load(Ordering::SeqCst) != LAYER_DESKTOP {
            let _ = win.set_focus();
        }
    }
}

#[tauri::command]
fn set_window_mode(app: tauri::AppHandle, compact: bool) {
    COMPACT_MODE.store(compact, Ordering::SeqCst);
    if let Some(win) = app.get_webview_window("main") {
        ADJUSTING.store(true, Ordering::SeqCst);
        let _ = win.set_maximizable(!compact);
        if compact {
            let _ = win.unmaximize();
            let (work, scale) = find_monitor_for_window(&win).unwrap_or((
                Rect { x: 0, y: 0, w: 1920, h: 1040 },
                1.0,
            ));
            let saved_lw = read_settled_logical_w();
            let (w, h) = if saved_lw >= MIN_COMPACT_W_LOGICAL {
                let lw = saved_lw.clamp(MIN_COMPACT_W_LOGICAL, MAX_COMPACT_W_LOGICAL);
                (lw, (lw / CARD_ASPECT).round())
            } else {
                compute_initial_compact_logical(work.w, work.h, scale)
            };
            let _ = win.set_size(LogicalSize::new(w, h));
            if let Ok(sz) = win.inner_size() {
                record_settled_size(sz.width, sz.height, Some(scale));
            }
            if WINDOW_LAYER.load(Ordering::SeqCst) == LAYER_DESKTOP {
                win32::apply_native_layer(get_hwnd(&win), LAYER_DESKTOP);
            }
        } else {
            // Temporarily lift desktop-layer pinning so full gallery view is normal & interactive
            if WINDOW_LAYER.load(Ordering::SeqCst) == LAYER_DESKTOP {
                win32::apply_native_layer(get_hwnd(&win), LAYER_NORMAL);
            }
            let (w, h) = find_monitor_for_window(&win)
                .map(|(work, scale)| compute_expanded_logical(work.w, work.h, scale))
                .unwrap_or((960.0, 680.0));
            let _ = win.set_size(LogicalSize::new(w, h));
            let _ = win.center();
        }
        ADJUSTING.store(false, Ordering::SeqCst);
        settle_window_geometry(&app);
        let _ = win.show();
        if !compact || WINDOW_LAYER.load(Ordering::SeqCst) != LAYER_DESKTOP {
            let _ = win.set_focus();
        }
    }
}

#[tauri::command]
fn begin_window_drag(app: tauri::AppHandle, token: u64) -> (i32, i32) {
    let pos = app
        .get_webview_window("main")
        .and_then(|w| w.outer_position().ok())
        .map(|p| (p.x, p.y))
        .unwrap_or((0, 0));
    let native_cursor = win32::get_native_cursor_pos();
    let (cx, cy, use_native) = match native_cursor {
        Some((x, y)) => (x, y, true),
        None => (0, 0, false),
    };
    if let Ok(mut guard) = DRAG_ANCHOR.lock() {
        *guard = Some(DragAnchor {
            token,
            win_x: pos.0,
            win_y: pos.1,
            cursor_x: cx,
            cursor_y: cy,
            use_native_cursor: use_native,
        });
    }
    DRAGGING.store(true, Ordering::SeqCst);
    pos
}

/// Moves window smoothly using native physical cursor coordinates (immune to mixed-DPI jumps)
/// and clamps across valid multi-monitor corridors without dead-zone overhang or wall-jumps.
#[tauri::command]
fn drag_window_step(app: tauri::AppHandle, token: u64, fallback_dx: i32, fallback_dy: i32) {
    let Some(win) = app.get_webview_window("main") else { return };
    let anchor = DRAG_ANCHOR.lock().ok().and_then(|g| *g);
    let Some(anchor) = anchor else { return };
    if anchor.token != token {
        return;
    }

    let (dx, dy) = if anchor.use_native_cursor {
        match win32::get_native_cursor_pos() {
            Some((cx, cy)) => (cx - anchor.cursor_x, cy - anchor.cursor_y),
            None => (fallback_dx, fallback_dy),
        }
    } else {
        (fallback_dx, fallback_dy)
    };

    let target_x = anchor.win_x + dx;
    let target_y = anchor.win_y + dy;
    let Ok(size) = win.outer_size() else { return };
    let areas: Vec<Rect> = collect_monitor_areas(&win).into_iter().map(|(r, _)| r).collect();
    let (nx, ny) = clamp_drag_across_monitors(target_x, target_y, size.width, size.height, &areas);

    let _ = win.set_position(PhysicalPosition::new(nx, ny));
}

#[tauri::command]
fn end_window_drag(app: tauri::AppHandle, token: u64) {
    let matched = if let Ok(mut guard) = DRAG_ANCHOR.lock() {
        if guard.map(|a| a.token == token).unwrap_or(false) {
            *guard = None;
            true
        } else {
            false
        }
    } else {
        false
    };
    if !matched {
        return;
    }
    DRAGGING.store(false, Ordering::SeqCst);
    settle_window_geometry(&app);
}

#[tauri::command]
fn hide_to_tray(app: tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.hide();
        let _ = win.emit("desktop-hidden", ());
    }
}

#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        persist_current_window_state(&win);
    }
    app.exit(0);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(TrayMenuState {
            pin_item: Mutex::new(None),
            desktop_item: Mutex::new(None),
            autostart_item: Mutex::new(None),
            tray: Mutex::new(None),
        })
        .invoke_handler(tauri::generate_handler![
            set_pin,
            set_window_layer,
            get_window_layer,
            get_platform_capabilities,
            get_autostart,
            set_autostart,
            update_tray_weather,
            set_compact_preset,
            set_window_mode,
            hide_to_tray,
            begin_window_drag,
            drag_window_step,
            end_window_drag,
            quit_app
        ])
        .setup(|app| {
            start_background_worker(app.handle().clone());
            win32::sync_autostart_if_enabled();

            let saved_state = load_window_state();
            let initial_layer = {
                let raw = saved_state.map(|s| s.layer).unwrap_or(LAYER_NORMAL);
                #[cfg(any(windows, target_os = "macos"))]
                {
                    raw
                }
                #[cfg(not(any(windows, target_os = "macos")))]
                {
                    if raw == LAYER_DESKTOP {
                        LAYER_NORMAL
                    } else {
                        raw
                    }
                }
            };

            let show_i = MenuItemBuilder::with_id("show", "显示 / 隐藏窗口").build(app)?;
            let refresh_i = MenuItemBuilder::with_id("refresh", "刷新实时天气").build(app)?;
            let pin_i = CheckMenuItemBuilder::with_id("pin", "置顶显示")
                .checked(initial_layer == LAYER_TOP)
                .build(app)?;
            #[cfg(windows)]
            let desktop_i = CheckMenuItemBuilder::with_id("desktop_layer", "嵌入桌面底层 (Win+D保留)")
                .checked(initial_layer == LAYER_DESKTOP)
                .build(app)?;
            #[cfg(target_os = "macos")]
            let desktop_i = CheckMenuItemBuilder::with_id("desktop_layer", "嵌入桌面底层 (全桌面常驻)")
                .checked(initial_layer == LAYER_DESKTOP)
                .build(app)?;
            let autostart_i = CheckMenuItemBuilder::with_id("autostart", "开机自动启动")
                .checked(win32::get_autostart_enabled())
                .build(app)?;
            let mode_i = MenuItemBuilder::with_id("mode", "切换小窗 / 完整窗口").build(app)?;
            let sep1 = PredefinedMenuItem::separator(app)?;
            let sep2 = PredefinedMenuItem::separator(app)?;
            let quit_i = MenuItemBuilder::with_id("quit", "退出 Pixel Weather").build(app)?;

            {
                let st = app.state::<TrayMenuState>();
                if let Ok(mut g) = st.pin_item.lock() {
                    *g = Some(pin_i.clone());
                };
                #[cfg(any(windows, target_os = "macos"))]
                {
                    if let Ok(mut g) = st.desktop_item.lock() {
                        *g = Some(desktop_i.clone());
                    };
                };
                if let Ok(mut g) = st.autostart_item.lock() {
                    *g = Some(autostart_i.clone());
                };
            }

            #[cfg(any(windows, target_os = "macos"))]
            let menu = MenuBuilder::new(app)
                .items(&[
                    &show_i,
                    &refresh_i,
                    &sep1,
                    &pin_i,
                    &desktop_i,
                    &autostart_i,
                    &mode_i,
                    &sep2,
                    &quit_i,
                ])
                .build()?;

            #[cfg(not(any(windows, target_os = "macos")))]
            let menu = MenuBuilder::new(app)
                .items(&[
                    &show_i,
                    &refresh_i,
                    &sep1,
                    &pin_i,
                    &autostart_i,
                    &mode_i,
                    &sep2,
                    &quit_i,
                ])
                .build()?;

            let autostart_handle = autostart_i.clone();
            let mut tray_builder = TrayIconBuilder::with_id("main-tray")
                .menu(&menu)
                .tooltip("Pixel Weather · 左键显隐 / 右键菜单")
                .show_menu_on_left_click(false)
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "show" => toggle_window_visibility(app),
                    "refresh" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.emit("desktop-refresh", ());
                        }
                    }
                    "pin" => {
                        let next = if WINDOW_LAYER.load(Ordering::SeqCst) == LAYER_TOP {
                            LAYER_NORMAL
                        } else {
                            LAYER_TOP
                        };
                        apply_layer_internal(app, next);
                    }
                    #[cfg(any(windows, target_os = "macos"))]
                    "desktop_layer" => {
                        let next = if WINDOW_LAYER.load(Ordering::SeqCst) == LAYER_DESKTOP {
                            LAYER_NORMAL
                        } else {
                            LAYER_DESKTOP
                        };
                        apply_layer_internal(app, next);
                    }
                    "autostart" => {
                        let target = !win32::get_autostart_enabled();
                        let ok = win32::set_autostart_enabled(target);
                        let actual = if ok { target } else { win32::get_autostart_enabled() };
                        let _ = autostart_handle.set_checked(actual);
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.emit("desktop-autostart-changed", actual);
                        }
                    }
                    "mode" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.unminimize();
                            let _ = win.set_focus();
                            let _ = win.emit("desktop-mode-toggle", ());
                        }
                    }
                    "quit" => {
                        if let Some(win) = app.get_webview_window("main") {
                            persist_current_window_state(&win);
                        }
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        toggle_window_visibility(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            let tray = tray_builder.build(app)?;
            if let Ok(mut g) = app.state::<TrayMenuState>().tray.lock() {
                *g = Some(tray);
            }

            if let Some(win) = app.get_webview_window("main") {
                win32::install_subclass(get_hwnd(&win));
                let _ = win.set_maximizable(false);

                let areas = collect_monitor_areas(&win);
                let rects: Vec<Rect> = areas.iter().map(|(r, _)| *r).collect();

                ADJUSTING.store(true, Ordering::SeqCst);
                if let Some(st) = saved_state {
                    let probe_w = (st.logical_w.round() as u32).max(188);
                    let probe_h = ((probe_w as f64) / CARD_ASPECT).round() as u32;
                    let target_rect = pick_best_work_area(st.x, st.y, probe_w, probe_h, &rects);
                    let target_scale = target_rect
                        .and_then(|tr| areas.iter().find(|(r, _)| *r == tr).map(|(_, s)| *s))
                        .unwrap_or(1.0);
                    if let Some(work) = target_rect {
                        let (pw, ph) = compute_dpi_preserved_physical(
                            st.logical_w,
                            work.w,
                            work.h,
                            target_scale,
                        );
                        let (cx, cy) = clamp_rect_to_work_area(st.x, st.y, pw, ph, work);
                        let _ = win.set_position(PhysicalPosition::new(cx, cy));
                        let _ = win.set_size(PhysicalSize::new(pw, ph));
                        record_settled_size(pw, ph, Some(target_scale));
                    }
                } else {
                    let target_mon = win
                        .primary_monitor()
                        .ok()
                        .flatten()
                        .map(|m| {
                            let wa = m.work_area();
                            (
                                Rect {
                                    x: wa.position.x,
                                    y: wa.position.y,
                                    w: wa.size.width,
                                    h: wa.size.height,
                                },
                                m.scale_factor(),
                            )
                        })
                        .or_else(|| find_monitor_for_window(&win));
                    if let Some((work, scale)) = target_mon {
                        let (w, h) = compute_initial_compact_logical(work.w, work.h, scale);
                        let pw = (w * scale).round() as u32;
                        let ph = (h * scale).round() as u32;
                        let (bx, by) = compute_initial_bottom_right_position(work, pw, ph, scale);
                        let _ = win.set_position(PhysicalPosition::new(bx, by));
                        let _ = win.set_size(LogicalSize::new(w, h));
                        if let Ok(sz) = win.inner_size() {
                            record_settled_size(sz.width, sz.height, Some(scale));
                        }
                    }
                }
                ADJUSTING.store(false, Ordering::SeqCst);

                apply_layer_internal(app.handle(), initial_layer);
                settle_window_geometry(app.handle());
            }
            Ok(())
        })
        .on_window_event(|window, event| match event {
            WindowEvent::CloseRequested { api, .. } => {
                api.prevent_close();
                if let Some(wv) = window.app_handle().get_webview_window(window.label()) {
                    persist_current_window_state(&wv);
                }
                let _ = window.hide();
                let _ = window.emit("desktop-hidden", ());
            }
            WindowEvent::ScaleFactorChanged {
                scale_factor,
                new_inner_size,
                ..
            } => {
                if ADJUSTING.load(Ordering::SeqCst) {
                    return;
                }
                if COMPACT_MODE.load(Ordering::SeqCst) {
                    let saved_lw = read_settled_logical_w();
                    if saved_lw >= MIN_COMPACT_W_LOGICAL {
                        if let Some(wv) = window.app_handle().get_webview_window(window.label()) {
                            if let Some((work, _)) = find_monitor_for_window(&wv) {
                                let (pw, ph) = compute_dpi_preserved_physical(
                                    saved_lw,
                                    work.w,
                                    work.h,
                                    *scale_factor,
                                );
                                if !DRAGGING.load(Ordering::SeqCst) {
                                    ADJUSTING.store(true, Ordering::SeqCst);
                                    let _ = window.set_size(PhysicalSize::new(pw, ph));
                                    ADJUSTING.store(false, Ordering::SeqCst);
                                }
                                record_settled_size(pw, ph, Some(*scale_factor));
                                schedule_settle();
                                return;
                            }
                        }
                    }
                }
                record_settled_size(new_inner_size.width, new_inner_size.height, Some(*scale_factor));
                schedule_settle();
            }
            WindowEvent::Moved(_) | WindowEvent::Resized(_) => {
                schedule_settle();
            }
            _ => {}
        })
        .run(tauri::generate_context!())
        .expect("error while running Pixel Weather");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn initial_position_places_window_at_bottom_right() {
        let work = Rect { x: 0, y: 0, w: 2560, h: 1368 };
        let (x, y) = compute_initial_bottom_right_position(work, 452, 465, 1.5);
        // 20 logical px * 1.5 = 30 physical px margin from right & bottom work-area edges
        assert_eq!(x, 2560 - 452 - 30);
        assert_eq!(y, 1368 - 465 - 30);
    }

    #[test]
    fn initial_size_adapts_across_resolutions_and_dpi() {
        let (w1, h1) = compute_initial_compact_logical(1920, 1040, 1.0);
        assert!((w1 / h1 - CARD_ASPECT).abs() < 0.02);
        assert!(h1 >= 284.0 && h1 <= 380.0);

        let (w2, h2) = compute_initial_compact_logical(1920, 1040, 1.25);
        assert!(h2 < h1);
        assert!((w2 / h2 - CARD_ASPECT).abs() < 0.02);

        let (w3, h3) = compute_initial_compact_logical(3840, 2100, 1.5);
        assert!(h3 <= 380.0 && w3 <= 375.0);

        let (w4, h4) = compute_initial_compact_logical(1366, 728, 1.0);
        assert!(h4 <= 728.0 && w4 <= 1366.0);
    }

    #[test]
    fn expanded_size_never_exceeds_high_dpi_work_area() {
        let (w1, h1) = compute_expanded_logical(1920, 1040, 2.0);
        assert!(w1 <= 960.0 && h1 <= 520.0);

        let (w2, h2) = compute_expanded_logical(1366, 728, 1.5);
        assert!(w2 <= 1366.0 / 1.5 + 0.01 && h2 <= 728.0 / 1.5 + 0.01);

        let (w3, h3) = compute_expanded_logical(2560, 1400, 1.0);
        assert!(w3 >= 760.0 && w3 <= 1120.0 && h3 >= 580.0 && h3 <= 800.0);
    }

    #[test]
    fn compact_resize_preserves_axis_and_fits_work_area() {
        let (w, h) = fit_compact_physical_size(500, 412, 400, 412, 1920, 1040, 1.0);
        assert_eq!(w, 500);
        assert!((w as f64 / h as f64 - CARD_ASPECT).abs() < 0.02);

        let (w2, h2) = fit_compact_physical_size(400, 520, 400, 412, 1920, 1040, 1.0);
        assert!(h2 >= 515 && h2 <= 525);
        assert!((w2 as f64 / h2 as f64 - CARD_ASPECT).abs() < 0.02);

        let (w3, h3) = fit_compact_physical_size(120, 100, 300, 309, 1920, 1040, 1.0);
        assert!(w3 >= MIN_COMPACT_W_LOGICAL as u32);
        assert!((w3 as f64 / h3 as f64 - CARD_ASPECT).abs() < 0.02);
    }

    #[test]
    fn wm_sizing_locks_aspect_and_anchor_edges() {
        let work = Rect { x: 0, y: 0, w: 1920, h: 1040 };
        let mut r = RectBounds { left: 200, top: 150, right: 600, bottom: 450 };
        enforce_aspect_sizing(win32::WMSZ_RIGHT, &mut r, work, 1.0);
        assert_eq!(r.left, 200);
        assert_eq!(r.top, 150);
        let w = (r.right - r.left) as f64;
        let h = (r.bottom - r.top) as f64;
        assert!((w / h - CARD_ASPECT).abs() < 0.02);

        let mut r2 = RectBounds { left: 100, top: 100, right: 500, bottom: 500 };
        enforce_aspect_sizing(win32::WMSZ_TOPLEFT, &mut r2, work, 1.0);
        assert_eq!(r2.right, 500);
        assert_eq!(r2.bottom, 500);
        let w2 = (r2.right - r2.left) as f64;
        let h2 = (r2.bottom - r2.top) as f64;
        assert!((w2 / h2 - CARD_ASPECT).abs() < 0.02);
        assert!(r2.left >= 0 && r2.top >= 0);

        // Diagonal shrink along single axis should shrink smoothly (not stay locked to larger axis)
        let mut r3 = RectBounds { left: 100, top: 100, right: 440, bottom: 512 };
        enforce_aspect_sizing(win32::WMSZ_BOTTOMRIGHT, &mut r3, work, 1.0);
        assert_eq!(r3.left, 100);
        assert_eq!(r3.top, 100);
        assert!(r3.right - r3.left < 400);
        let w3 = (r3.right - r3.left) as f64;
        let h3 = (r3.bottom - r3.top) as f64;
        assert!((w3 / h3 - CARD_ASPECT).abs() < 0.02);
    }

    #[test]
    fn persist_guard_and_tooltip_truncation() {
        assert!(!is_valid_persist_position(-32000, -32000));
        assert!(is_valid_persist_position(-1920, 200));
        assert!(is_valid_persist_position(480, 315));
        let long_tip = "北京 ".repeat(60);
        let truncated = truncate_tooltip_utf16(&long_tip, 120);
        assert!(truncated.encode_utf16().count() <= 120);
    }

    #[test]
    fn window_state_roundtrip_and_validation() {
        let st = SavedWindowState {
            x: -1400,
            y: 120,
            logical_w: 280.5,
            layer: LAYER_DESKTOP,
        };
        let text = format_window_state(st);
        let parsed = parse_window_state(&text).expect("valid state");
        assert_eq!(parsed.x, -1400);
        assert_eq!(parsed.y, 120);
        assert!((parsed.logical_w - 280.5).abs() < 0.01);
        assert_eq!(parsed.layer, LAYER_DESKTOP);

        assert!(parse_window_state("x=10\ny=20\nlogical_w=20\n").is_none());
    }

    #[test]
    fn dpi_preserved_physical_keeps_visual_size_consistent() {
        let (w100, h100) = compute_dpi_preserved_physical(300.0, 1920, 1040, 1.0);
        let (w150, h150) = compute_dpi_preserved_physical(300.0, 2880, 1560, 1.5);
        assert_eq!(w100, 300);
        assert_eq!(w150, 450);
        assert!((w100 as f64 / h100 as f64 - CARD_ASPECT).abs() < 0.02);
        assert!((w150 as f64 / h150 as f64 - CARD_ASPECT).abs() < 0.02);
    }

    #[test]
    fn work_area_clamp_blocks_all_four_edges() {
        let work = Rect { x: 0, y: 0, w: 1920, h: 1040 };
        assert_eq!(clamp_rect_to_work_area(-100, 50, 340, 350, work), (0, 50));
        assert_eq!(clamp_rect_to_work_area(1800, 50, 340, 350, work), (1580, 50));
        assert_eq!(clamp_rect_to_work_area(100, -40, 340, 350, work), (100, 0));
        assert_eq!(clamp_rect_to_work_area(100, 900, 340, 350, work), (100, 690));
    }

    #[test]
    fn multi_monitor_drag_clamping_stays_inside_real_work_areas() {
        let left = Rect { x: -1920, y: 0, w: 1920, h: 1040 };
        let main = Rect { x: 0, y: 0, w: 1920, h: 1040 };
        let areas = [left, main];

        assert_eq!(clamp_drag_across_monitors(-150, 200, 340, 350, &areas), (-150, 200));
        assert_eq!(clamp_drag_across_monitors(-2100, 200, 340, 350, &areas), (-1920, 200));
        assert_eq!(clamp_drag_across_monitors(1750, 200, 340, 350, &areas), (1580, 200));
        assert_eq!(clamp_drag_across_monitors(100, 900, 340, 350, &areas), (100, 690));
    }

    #[test]
    fn staggered_multi_monitor_prevents_dead_zone_overhang() {
        let left = Rect { x: -1920, y: 0, w: 1920, h: 1080 };
        let right = Rect { x: 0, y: 300, w: 1920, h: 780 };
        let areas = [left, right];

        let (x, y) = clamp_drag_across_monitors(-100, 100, 340, 350, &areas);
        let in_left = x >= left.x && x + 340 <= left.x + left.w as i32 && y >= left.y && y + 350 <= left.y + left.h as i32;
        let in_corridor = x >= left.x && x + 340 <= right.x + right.w as i32 && y >= 300 && y + 350 <= 1080;
        assert!(in_left || in_corridor, "window leaked into dead zone at ({}, {})", x, y);
    }

    #[test]
    fn unequal_vertical_monitors_prevent_dead_zone_and_wall_jump() {
        let top = Rect { x: 0, y: -1080, w: 1920, h: 1080 };
        let bottom = Rect { x: 0, y: 0, w: 1280, h: 720 };
        let areas = [top, bottom];

        let (x, y) = clamp_drag_across_monitors(1400, -100, 340, 350, &areas);
        let in_top = x >= top.x && x + 340 <= top.x + top.w as i32 && y >= top.y && y + 350 <= top.y + top.h as i32;
        let in_corridor = x >= 0 && x + 340 <= 1280 && y >= -1080 && y + 350 <= 720;
        assert!(in_top || in_corridor, "window leaked into vertical dead zone at ({}, {})", x, y);
    }

    #[test]
    fn macos_launch_agent_plist_escapes_xml_and_sets_run_at_load() {
        let plist = format_macos_launch_agent_plist("/Applications/Pixel & <Weather>.app/Contents/MacOS/pixel-weather");
        assert!(plist.contains("<string>com.pixelweather.desktop</string>"));
        assert!(plist.contains("<string>/Applications/Pixel &amp; &lt;Weather&gt;.app/Contents/MacOS/pixel-weather</string>"));
        assert!(plist.contains("<key>RunAtLoad</key>\n  <true/>"));

        let moved = format_macos_launch_agent_plist("/Users/me/Applications/Pixel Weather.app/Contents/MacOS/pixel-weather");
        assert!(!should_refresh_autostart_content(&plist, &plist));
        assert!(should_refresh_autostart_content(&plist, &moved));
    }

    #[test]
    fn linux_autostart_desktop_entry_formats_and_escapes_exec() {
        let entry = format_linux_autostart_desktop("/home/user/My Apps/Pixel \"$100%f`app`.AppImage");
        assert!(entry.contains("[Desktop Entry]"));
        assert!(entry.contains("Exec=\"/home/user/My Apps/Pixel \\\"\\$100%%f\\`app\\`.AppImage\""));
        assert!(entry.contains("X-GNOME-Autostart-enabled=true"));
    }
}
