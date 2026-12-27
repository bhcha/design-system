#[cfg(all(feature = "parity", debug_assertions))]
mod parity;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(all(feature = "parity", debug_assertions))]
    let builder = parity::configure(builder);
    builder
        .run(tauri::generate_context!())
        .expect("Tauri 앱을 실행하지 못했다");
}
