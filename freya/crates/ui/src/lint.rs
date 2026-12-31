//! 값 금지 시험. `ui`와 `gallery`의 코드에 색과 픽셀 값을 직접 쓰지 못하게 한다.
//!
//! 값은 `Theme`, `space(n)`, `tokens::line`에서 온다. 0은 값이 아니라 "없음"이라 받는다.
//! `#[cfg(test)]`가 붙은 것과 주석, 문자열은 보지 않는다. 비율(`fade`, `percent`, `flex`)의 숫자는 받는다.
use std::{
    fs,
    path::{Path, PathBuf},
};

/// 괄호 안 어디에든 숫자가 바로 있으면 안 되는 부름.
const NUMBER_FREE: &[&str] = &[
    "Size::px(",
    "Gaps::new(",
    "Gaps::new_all(",
    "Gaps::new_symmetric(",
    "CornerRadius::new(",
    "CornerRadius::new_all(",
    ".font_size(",
    ".corner_radius(",
    ".padding(",
    ".margin(",
    ".spacing(",
    ".letter_spacing(",
    ".line_height(",
    ".top(",
    ".left(",
    ".right(",
    ".bottom(",
    ".offset_x(",
    ".offset_y(",
    ".blur(",
    ".spread(",
    ".stroke_width(",
    ".width(",
    ".height(",
    ".min_width(",
    ".min_height(",
    ".max_width(",
    ".max_height(",
    ".x(",
    ".y(",
    ".background(",
    ".color(",
    ".fill(",
];

/// 아예 쓰면 안 되는 것. 색은 `Theme`에서만 온다.
const BANNED: &[&str] = &[
    "Color::from_",
    "Color::from(",
    "Color::new(",
    "Color::WHITE",
    "Color::BLACK",
    "Color::RED",
    "Color::GREEN",
    "Color::BLUE",
    ".rounded",
    ".background((",
    ".color((",
    ".fill((",
    ".font_weight(",
    ".font_family(",
];

/// 글자 상자를 만드는 파일. 굵기와 글꼴 이름을 토큰에서 받아 직접 부른다.
const TEXT_FILE: &str = "text.rs";

/// 이름 있는 숫자도 값이다. 여기 적은 것만 받는다.
const ALLOWED_CONSTANTS: &[(&str, &str)] = &[
    // 표본 창의 크기. 디자인 시스템의 값이 아니다.
    ("gallery/src/main.rs", "SIZE"),
];

/// 비율이라 숫자를 바로 써도 되는 부름.
const RATIOS: &[&str] = &["space(", "fade(", "percent(", "flex("];

fn problems(file: &str, source: &str) -> Vec<String> {
    let code = without_tests(&without_text(source));
    let mut found = Vec::new();
    let mut report = |at: usize, what: &str| {
        let line = code[..at].matches('\n').count() + 1;
        found.push(format!("{file}:{line}: {what}"));
    };
    for name in BANNED {
        let allowed = file.ends_with(TEXT_FILE) && name.starts_with(".font_");
        for (at, _) in code.match_indices(name).filter(|_| !allowed) {
            report(at, name);
        }
    }
    for name in NUMBER_FREE {
        for (at, _) in code.match_indices(name) {
            let arguments = arguments(&code[at + name.len()..]);
            if has_bare_number(arguments) {
                report(at, &format!("{name}{arguments})"));
            }
        }
    }
    for (at, name) in number_names(&code) {
        if !ALLOWED_CONSTANTS.contains(&(file, name.as_str())) {
            report(at, &format!("이름 있는 숫자 {name}"));
        }
    }
    found
}

/// 주석과 문자열 안의 글을 지운다. 줄 수는 지킨다.
fn without_text(source: &str) -> String {
    let letters: Vec<char> = source.chars().collect();
    let starts = |at: usize, text: &str| {
        let text: Vec<char> = text.chars().collect();
        letters.get(at..at + text.len()) == Some(&text[..])
    };
    let mut out = String::new();
    let mut at = 0;
    while at < letters.len() {
        // 지울 부분의 끝. 지운 자리에는 줄바꿈만 남긴다.
        let end = if starts(at, "//") {
            (at..letters.len()).find(|at| letters[*at] == '\n')
        } else if starts(at, "/*") {
            (at + 2..letters.len())
                .find(|at| starts(*at, "*/"))
                .map(|at| at + 2)
        } else if letters[at] == '\'' {
            // 글자 하나. 수명('static)은 닫는 따옴표가 없다.
            let close = at + if starts(at + 1, "\\") { 3 } else { 2 };
            if letters.get(close) != Some(&'\'') {
                out.push('\'');
                at += 1;
                continue;
            }
            Some(close + 1)
        } else if letters[at] == '"' {
            let hashes = out
                .chars()
                .rev()
                .take_while(|letter| *letter == '#')
                .count();
            let raw = out.trim_end_matches('#').ends_with('r');
            let mut next = at + 1;
            loop {
                match letters.get(next) {
                    None => break,
                    Some('\\') if !raw => next += 1,
                    Some('"') if !raw || starts(next + 1, &"#".repeat(hashes)) => break,
                    _ => {}
                }
                next += 1;
            }
            Some(next + 1)
        } else {
            out.push(letters[at]);
            at += 1;
            continue;
        };
        let end = end.unwrap_or(letters.len()).min(letters.len());
        if letters[at] == '"' {
            out.push_str("\"\"");
        }
        out.extend(letters[at..end].iter().filter(|letter| **letter == '\n'));
        at = end;
    }
    out
}

/// `#[cfg(test)]`가 붙은 것 하나씩만 지운다. 그 뒤의 코드는 본다.
fn without_tests(code: &str) -> String {
    const MARK: &str = "#[cfg(test)]";
    let mut out = String::new();
    let mut rest = code;
    while let Some(at) = rest.find(MARK) {
        out.push_str(&rest[..at]);
        let mut depth = 0;
        let end = rest[at..].char_indices().find_map(|(offset, letter)| {
            match letter {
                '{' => depth += 1,
                '}' => depth -= 1,
                _ => {}
            }
            let closed = letter == '}' || letter == ';';
            (depth == 0 && closed).then_some(at + offset + 1)
        });
        let end = end.unwrap_or(rest.len());
        out.extend(rest[at..end].chars().filter(|letter| *letter == '\n'));
        rest = &rest[end..];
    }
    out + rest
}

/// `const PAD: f32 = 8.;`이나 `let pad = 8.;`처럼 숫자에 이름만 붙인 것.
fn number_names(code: &str) -> Vec<(usize, String)> {
    let mut found = Vec::new();
    for word in ["const ", "static ", "let "] {
        for (at, _) in code.match_indices(word) {
            let before = code[..at].chars().next_back();
            if before.is_some_and(|letter| letter.is_alphanumeric() || letter == '_') {
                continue;
            }
            // `[f32; 2]`의 `;`에서 끊지 않게 대괄호 안은 지나간다.
            let statement = &code[at + word.len()..];
            let mut depth = 0;
            let end = statement.find(|letter| {
                match letter {
                    '[' | '(' | '{' => depth += 1,
                    ']' | ')' | '}' => depth -= 1,
                    _ => {}
                }
                letter == ';' && depth <= 0
            });
            let statement = &statement[..end.unwrap_or(statement.len())];
            let Some((left, right)) = statement.split_once('=') else {
                continue;
            };
            let float = |text: &str| text.contains("f32") || text.contains("f64");
            let literal = right.trim();
            let bad = if word == "let " {
                let digits = literal.trim_end_matches("f32").trim_end_matches("f64");
                let number = digits.trim_end_matches('_').parse::<f64>();
                number.is_ok_and(|number| number != 0.)
                    && (float(left) || float(literal) || literal.contains('.'))
            } else {
                float(left) && has_bare_number(right)
            };
            if bad {
                let name = left.trim_start_matches("mut ").split([':', ' ']).next();
                found.push((at, name.unwrap_or_default().to_string()));
            }
        }
    }
    found
}

/// 여는 괄호 뒤부터 짝이 맞는 닫는 괄호 앞까지.
fn arguments(rest: &str) -> &str {
    let mut depth = 1;
    for (at, letter) in rest.char_indices() {
        match letter {
            '(' => depth += 1,
            ')' => depth -= 1,
            _ => {}
        }
        if depth == 0 {
            return &rest[..at];
        }
    }
    rest
}

/// `space(..)` 같은 비율 밖에 0이 아닌 숫자가 있는가.
fn has_bare_number(arguments: &str) -> bool {
    let mut rest = arguments.to_string();
    for ratio in RATIOS {
        while let Some(at) = rest.find(ratio) {
            let inside = at + ratio.len();
            let end = inside + self::arguments(&rest[inside..]).len();
            rest.replace_range(at..(end + 1).min(rest.len()), "");
        }
    }
    if rest.contains("0x") {
        return true;
    }
    let mut previous = ' ';
    let mut number = String::new();
    for letter in rest.chars().chain([' ']) {
        // `size4`의 4와 `pair.1`의 1은 이름의 일부다.
        let part_of_name = previous.is_alphanumeric() || matches!(previous, '_' | '.');
        if letter.is_ascii_digit() && (!number.is_empty() || !part_of_name) {
            number.push(letter);
        } else if !number.is_empty() {
            if !number.trim_start_matches('0').is_empty() {
                return true;
            }
            if letter != '.' {
                number.clear();
            }
        }
        previous = letter;
    }
    false
}

fn rust_files(folder: &Path, out: &mut Vec<PathBuf>) {
    for entry in fs::read_dir(folder).unwrap() {
        let path = entry.unwrap().path();
        if path.is_dir() {
            rust_files(&path, out);
        } else if path.extension().is_some_and(|extension| extension == "rs") {
            out.push(path);
        }
    }
}

#[test]
fn no_values_outside_tokens() {
    let crates = Path::new(env!("CARGO_MANIFEST_DIR")).parent().unwrap();
    let mut files = Vec::new();
    for name in ["ui/src", "gallery/src"] {
        rust_files(&crates.join(name), &mut files);
    }
    files.retain(|path| !path.ends_with("ui/src/lint.rs"));
    assert!(files.len() > 20, "볼 파일을 찾지 못했다");
    let found: Vec<String> = files
        .iter()
        .flat_map(|path| {
            problems(
                &path.strip_prefix(crates).unwrap().display().to_string(),
                &fs::read_to_string(path).unwrap(),
            )
        })
        .collect();
    assert!(found.is_empty(), "토큰 밖의 값:\n{}", found.join("\n"));
}

#[test]
fn catches_values() {
    for bad in [
        "rect().padding(8.)",
        "rect().padding(Gaps::new(8., 0., 0., 0.))",
        "Gaps::new_all(4.)",
        "rect().width(Size::px(120.))",
        "rect().width(Size::px(\n    120.,\n))",
        "rect().width(Size::px(space(2.) + 1.))",
        "label().font_size(14)",
        "rect().corner_radius((8., 0.))",
        "rect().background(Color::from_rgb(1, 2, 3))",
        "rect().background((255, 255, 255))",
        "rect().spacing(0.5)",
        "label().font_weight(500)",
        "Border::new().width(3.)",
        "Shadow::new().x(3.)",
        "Shadow::new().x(0.).y(7.)",
        "rect().background(0xff0000)",
        "rect().background(fade(ink, 30.)).color(7)",
        "Color::from((1, 2, 3))",
        "const PAD: f32 = 8.;",
        "static GAPS: [f32; 2] = [0., 3.];",
        "let pad = 8.;",
        "let mut pad: f32 = 8_f32;",
        "a(\"https://x\"); rect().padding(8.)",
        "a('\"'); rect().padding(8.) // \"",
        "a(r#\"\"//\"#); rect().padding(8.)",
        "#[cfg(test)] use a::b; rect().padding(8.)",
        "#[cfg(test)] mod tests { fn a() {} } fn b() { rect().padding(8.) }",
    ] {
        assert!(!problems("a.rs", bad).is_empty(), "잡지 못했다: {bad}");
    }
}

#[test]
fn passes_tokens() {
    for good in [
        "rect().padding(space(2.))",
        "rect().padding(Gaps::new(space(2.), 0., space(1.5), 0.))",
        "rect().width(Size::px(theme.control.icon))",
        "rect().corner_radius(theme.radius.xl2)",
        "rect().width(Size::px(space(2.) + line::HAIRLINE))",
        "rect().padding(pair.1)",
        "rect().background(fade(theme.color.input, 30.))",
        "rect().width(Size::window_percent(100.)).height(Size::flex(1.))",
        "const PAD: f32 = space(2.);",
        "const NAMES: [&str; 2] = [\"a 8.\", \"b\"];",
        "let count = 3;",
        "let half = width / 2.;",
        "a(\"rect().padding(8.)\")",
        "rect() // .padding(8.)",
        "#[cfg(test)] mod tests { fn a() { rect().padding(8.) } }",
    ] {
        let found = problems("a.rs", good);
        assert!(found.is_empty(), "{found:?}");
    }
}
