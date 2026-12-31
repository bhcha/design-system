//! 표본 앱을 실제 창으로 켠다.
//!
//! ```text
//! cargo run -p gallery -- <컴포넌트> [props JSON] [--base] [--light] [--bare] [--first-frame]
//! cargo run -p gallery -- tokens '{"view":"type"}'
//! ```
//!
//! `--first-frame`은 프로세스를 켠 때부터 첫 프레임을 그릴 때까지의 시간(밀리초)을 찍고 끝난다.
use std::{
    process::ExitCode,
    time::{Instant, SystemTime},
};

use freya::prelude::*;
use gallery::{EventLog, Request, app, scenes};
use tokens::{Mode, Tone, window_fonts::UNPACKED};

const SIZE: (f64, f64) = (720., 480.);

fn main() -> ExitCode {
    let started = Instant::now();
    let arguments: Vec<String> = std::env::args().skip(1).collect();
    let has = |flag: &str| arguments.iter().any(|argument| argument == flag);
    let mut plain = arguments
        .iter()
        .filter(|argument| !argument.starts_with("--"));
    let component = plain.next().map_or("overview", String::as_str).to_string();
    let props = match plain.next().map_or("{}", String::as_str).parse() {
        Ok(props) => props,
        Err(error) => {
            eprintln!("props가 JSON이 아니다: {error}");
            return ExitCode::FAILURE;
        }
    };
    if !scenes::NAMES.contains(&component.as_str())
        && !matches!(component.as_str(), "overview" | "tokens")
    {
        eprintln!("없거나 아직 만들지 않은 장면이다: {component}");
        eprintln!("있는 이름: {}", scenes::NAMES.join(", "));
        return ExitCode::FAILURE;
    }
    let request = Request {
        component,
        tone: if has("--base") { Tone::Base } else { Tone::App },
        mode: if has("--light") {
            Mode::Light
        } else {
            Mode::Dark
        },
        props,
        bare: has("--bare"),
    };
    let measure = has("--first-frame");
    let window = WindowConfig::new(move || {
        if measure {
            report_first_frame(started);
        }
        use_provide_context(|| State::create(Some(request.clone())));
        use_provide_context(EventLog::default);
        app()
    })
    .with_title("Freya 표본")
    .with_size(SIZE.0, SIZE.1);
    let mut config = LaunchConfig::new().with_window(window);
    for (family, bytes) in UNPACKED.iter() {
        config = config.with_font(*family, bytes.as_slice());
    }
    launch(config);
    ExitCode::SUCCESS
}

/// 첫 프레임을 내보낸 바로 뒤에 시간을 찍고 끝난다.
/// Freya는 프레임을 내보낸 뒤 `RenderingTicker`를 울린다. 플러그인 타입은 `freya`가 내보내지 않아 쓰지 않는다.
fn report_first_frame(started: Instant) {
    use_hook(move || {
        let ticker = RenderingTicker::get();
        spawn(async move {
            ticker.tick().await;
            let main = started.elapsed().as_secs_f64() * 1000.;
            let process = process_age().map_or(String::new(), |ms| format!(" process={ms:.1}"));
            println!("first-frame main={main:.1}{process}");
            std::process::exit(0);
        });
    });
}

/// 프로세스가 켜진 뒤 지난 밀리초. 켠 쪽이 `GALLERY_STARTED_MS`(1970년부터의 밀리초)를 주었을 때만 안다.
fn process_age() -> Option<f64> {
    let started: f64 = std::env::var("GALLERY_STARTED_MS").ok()?.parse().ok()?;
    let now = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .ok()?;
    Some(now.as_secs_f64() * 1000. - started)
}
