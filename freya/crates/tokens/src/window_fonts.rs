//! 실행 창과 테스트 렌더러가 함께 쓰는 글꼴 바이트.
//! macOS에서 freya-winit의 빈 글꼴 관리자는 WOFF2를 직접 열지 못하므로 먼저 푼다.
//!
//! 싣는 글꼴은 `woff2`로 눌려 있다. 장면마다 새 창을 띄우면 글꼴 전부를 매번 다시 푸는데, 이것이 장면
//! 하나의 시간 대부분이고 그동안 Skia의 잠금을 쥐어 다른 스레드도 기다린다. 그래서 프로세스마다 한 번만
//! 풀어 눌리지 않은 꼴(SFNT)로 묶어 둔다. 표의 내용은 Skia가 푼 그대로라 그림과 수치가 바뀌지 않는다.
use std::sync::LazyLock;

use crate::FONT_FILES;
use freya::engine::prelude::{FontMgr, SkData};

/// 글꼴 이름과 푼 바이트. 차례는 `FONT_FILES`와 같다.
pub static UNPACKED: LazyLock<Vec<(&'static str, Vec<u8>)>> = LazyLock::new(|| {
    FONT_FILES
        .iter()
        .map(|font| {
            // 원본을 직접 지원하는 환경을 위한 마지막 대안이다. 아래 검사에서 두 경로를 확인한다.
            let bytes = unpack(font.bytes).unwrap_or_else(|| font.bytes.to_vec());
            (font.family, bytes)
        })
        .collect()
});

/// 표들을 SFNT 하나로 묶는다. 머리 12바이트, 표마다 16바이트(이름, 검사 합, 자리, 길이), 4바이트로 맞춘 내용이다.
fn unpack(packed: &[u8]) -> Option<Vec<u8>> {
    let typeface = FontMgr::new().new_from_data(SkData::new_copy(packed), None)?;
    let mut tags = typeface.read_table_tags()?;
    tags.sort_unstable();
    let count = u16::try_from(tags.len()).ok()?;
    let power = u16::try_from(count.checked_ilog2()?).ok()?;
    let range = 16 << power;
    let outlines = u32::from_be_bytes(*b"CFF ");
    let version = if tags.contains(&outlines) {
        *b"OTTO"
    } else {
        [0, 1, 0, 0]
    };

    let mut head = version.to_vec();
    for number in [count, range, power, count * 16 - range] {
        head.extend(number.to_be_bytes());
    }
    let mut body = Vec::new();
    let start = head.len() + tags.len() * 16;
    for tag in tags {
        let table = typeface.copy_table_data(tag)?;
        let at = u32::try_from(start + body.len()).ok()?;
        let length = u32::try_from(table.len()).ok()?;
        body.extend_from_slice(&table);
        body.resize(body.len().next_multiple_of(4), 0);
        let written = &body[at as usize - start..];
        let sum = written.as_chunks::<4>().0.iter().fold(0_u32, |sum, word| {
            sum.wrapping_add(u32::from_be_bytes(*word))
        });
        for number in [tag, sum, at, length] {
            head.extend(number.to_be_bytes());
        }
    }
    head.extend(body);
    Some(head)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn all_fonts_load_in_the_window_font_manager() {
        // freya-winit의 launch_inner와 같은 초기화 경로로 검사한다.
        let manager = FontMgr::custom_empty().unwrap_or_default();
        assert_eq!(UNPACKED.len(), FONT_FILES.len());
        for (family, bytes) in UNPACKED.iter() {
            assert!(
                manager
                    .new_from_data(SkData::new_copy(bytes), None)
                    .is_some(),
                "창에서 {family} 읽기 실패"
            );
        }
    }
    #[test]
    fn unpacked_fonts_have_the_same_tables() {
        let read = |bytes: &[u8]| {
            FontMgr::new()
                .new_from_data(SkData::new_copy(bytes), None)
                .unwrap()
        };
        for (font, (family, bytes)) in FONT_FILES.iter().zip(UNPACKED.iter()) {
            assert_eq!(font.family, *family);
            assert_ne!(font.bytes, bytes, "{family}: 풀지 못했다");
            let (packed, plain) = (read(font.bytes), read(bytes));
            let mut tags = packed.read_table_tags().unwrap();
            let mut plain_tags = plain.read_table_tags().unwrap();
            tags.sort_unstable();
            plain_tags.sort_unstable();
            assert_eq!(tags, plain_tags, "{family}");
            for tag in tags {
                let (a, b) = (packed.copy_table_data(tag), plain.copy_table_data(tag));
                assert_eq!(
                    a.unwrap().as_bytes(),
                    b.unwrap().as_bytes(),
                    "{family}: {tag:x}"
                );
            }
        }
    }
}
