//! 글 속 주소를 링크로 만들어도 되는가. 원본의 `safeLinkHref`를 옮겼다.
//!
//! 글은 믿을 수 없는 입력이다. 모르는 꼴은 링크로 만들지 않는다. 원본은 브라우저의 `URL`로 읽는다.
//! 우리는 손으로 읽으므로 더 좁게 받는다. 국제화 도메인, IPv6, 역슬래시가 든 주소는 글자로 남는다.

/// 링크로 그려도 되는 주소면 다듬은 주소를 준다. http, https, mailto만 받는다.
pub fn safe_link(href: &str) -> Option<String> {
    let value = href.trim();
    let hidden = |letter: char| letter <= ' ' || letter == '\u{7f}' || letter == '\\';
    if value.contains(hidden) {
        return None;
    }
    let (scheme, rest) = value.split_once(':')?;
    let scheme = scheme.to_ascii_lowercase();
    if scheme == "mailto" {
        return Some(format!("mailto:{}", encode(rest, "")));
    }
    let port = match scheme.as_str() {
        "http" => "80",
        "https" => "443",
        _ => return None,
    };
    let rest = rest.strip_prefix("//")?;
    let split = rest.find(['/', '?', '#']).unwrap_or(rest.len());
    let (authority, tail) = rest.split_at(split);
    let authority = match authority.split_once(':') {
        None => host(authority)?,
        Some((name, number)) => {
            // `parse`는 앞의 `+`도 받는다.
            if !number.chars().all(|letter| letter.is_ascii_digit()) {
                return None;
            }
            number.parse::<u16>().ok()?;
            let name = host(name)?;
            if number == port {
                name
            } else {
                format!("{name}:{number}")
            }
        }
    };
    let slash = if tail.starts_with('/') { "" } else { "/" };
    let tail = encode(tail, "\"<>`{}");
    Some(format!("{scheme}://{authority}{slash}{tail}"))
}

/// 도메인이나 IPv4. 사용자 정보(`@`)가 들면 버린다.
fn host(name: &str) -> Option<String> {
    let allowed = |letter: char| letter.is_ascii_alphanumeric() || "-._".contains(letter);
    let named = name.starts_with(|letter: char| letter.is_ascii_alphanumeric());
    if !(named && name.chars().all(allowed)) {
        return None;
    }
    // 끝이 숫자면 브라우저는 IPv4로 읽는다. 점으로 나눈 네 십진수만 받고 8진, 16진, 줄인 꼴은 버린다.
    let last = name.trim_end_matches('.').rsplit('.').next()?;
    let hex = last.len() > 1 && last.as_bytes()[..2].eq_ignore_ascii_case(b"0x");
    if (hex || last.chars().all(|letter| letter.is_ascii_digit()))
        && name.parse::<std::net::Ipv4Addr>().is_err()
    {
        return None;
    }
    Some(name.to_ascii_lowercase())
}

/// ASCII가 아닌 글자와 `also`의 글자를 퍼센트로 적는다.
fn encode(text: &str, also: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for letter in text.chars() {
        if letter.is_ascii() && !also.contains(letter) {
            out.push(letter);
        } else {
            let mut bytes = [0; 4];
            for byte in letter.encode_utf8(&mut bytes).bytes() {
                out.push_str(&format!("%{byte:02X}"));
            }
        }
    }
    out
}
