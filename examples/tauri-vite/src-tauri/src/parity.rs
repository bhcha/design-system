use tauri::{AppHandle, Builder, Manager, Wry};

// 검사 전용 빌드에서만 결과를 stdout으로 돌려주고 종료한다.
#[tauri::command]
fn parity_result(app: AppHandle, result: String) {
    println!("PARITY {result}");
    app.exit(0);
}

pub fn configure(builder: Builder<Wry>) -> Builder<Wry> {
    builder
        .plugin(
            tauri::plugin::Builder::<Wry, ()>::new("parity")
                .js_init_script_on_all_frames(include_str!("../../parity/init.js"))
                .build(),
        )
        .invoke_handler(tauri::generate_handler![parity_result])
        .setup(|_app| {
            #[cfg(target_os = "macos")]
            {
                _app.set_activation_policy(tauri::ActivationPolicy::Accessory);
                // 완전히 가려진 WKWebView는 첫 requestAnimationFrame도 중단한다.
                // 사용자 앱의 포커스를 요청하지 않고 측정이 끝날 때까지만 검사 창을 띄운다.
                _app.get_webview_window("main")
                    .expect("검사 창이 없다")
                    .set_always_on_top(true)?;
            }
            let app = _app.handle().clone();
            // 가려진 WKWebView는 타이머를 멈출 수 있다. 문서가 준비될 때까지 호스트에서
            // 확인하고, 검사 중에도 웹뷰가 이벤트를 처리하도록 한다.
            std::thread::spawn(move || loop {
                std::thread::sleep(std::time::Duration::from_millis(500));
                let Some(window) = app.get_webview_window("main") else {
                    break;
                };
                window
                    .eval(concat!(
                        "if (document.readyState === 'complete' && !window.__parityStarted) {",
                        "window.__parityStarted=true;",
                        "(",
                        include_str!("../../parity/probe.js"),
                        ")()",
                        ".catch(error => ({error: String(error)}))",
                        ".then(report => window.__TAURI_INTERNALS__.invoke(",
                        "'parity_result', {result: JSON.stringify(report)}))}"
                    ))
                    .expect("동등성 측정 스크립트를 실행하지 못했다");
            });
            Ok(())
        })
}
