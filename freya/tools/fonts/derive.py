#!/usr/bin/env python3
"""싣는 글꼴 가운데 우리가 고친 것을 만든다: tools/fonts/derive.py <node_modules 폴더> <내보낼 폴더>

tools/fonts/requirements.txt의 꾸러미가 있어야 한다. 같은 판이면 같은 바이트가 나온다.

고치는 까닭과 결과는 assets/fonts/SOURCES.md에 있다.
- DS Hangul: Pretendard의 부분 파일에서, 원본의 CSS가 `unicode-range`로 맡긴 글자만 남긴다.
- DS Geist Book: Geist의 굵기 축을 450에 고정한다.
남긴 글자의 모양과 폭은 바꾸지 않는다. OFL-1.1의 조건에 맞춰 이름을 모두 바꾸고(`Pretendard`는 예약된 이름이다)
저작권과 라이선스 글은 그대로 둔다.
"""
import hashlib
import sys
from pathlib import Path

from fontTools import subset
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

# 원본 `globals.css`의 `Pretendard App`에 적힌 범위.
HANGUL = [
    (0x1100, 0x11FF),
    (0x3000, 0x303F),
    (0x3130, 0x318F),
    (0x3200, 0x32FF),
    (0xA960, 0xA97F),
    (0xAC00, 0xD7FF),
    (0xFF00, 0xFFEF),
]
PRETENDARD = "pretendard/dist/web/static/woff2-subset/Pretendard-{}.subset.woff2"
GEIST = "@fontsource-variable/geist/files/geist-{}-wght-normal.woff2"

# (원본, SHA-256, 만들 파일, 이름, 굵기)
JOBS = [
    (PRETENDARD.format("Regular"), "01dd73155fdfab7ce9b25224523e85a96927e21aef97f21957d41f1bfa7e3878", "ds-hangul-400.woff2", "DS Hangul 400", 400),
    (PRETENDARD.format("Medium"), "6f4e897a59138903ae64e814df059790cf0e0ff73b8595810145aee23204469f", "ds-hangul-450.woff2", "DS Hangul 450", 500),
    (PRETENDARD.format("SemiBold"), "4247dc5e260b92640c2cbd0e75091154647b71e1d5884116655e2903468c54cc", "ds-hangul-500.woff2", "DS Hangul 500", 600),
    (PRETENDARD.format("Bold"), "78eb71c33101ee7d4f8d1b777d193a12d00f8a296e712a8c417cf27abe946397", "ds-hangul-600.woff2", "DS Hangul 600", 700),
    (GEIST.format("latin"), "19f9c92546aa300c312235e3125af1b81394d8db9a4bc4a425cd5b641d2d54e1", "ds-geist-book-latin.woff2", "DS Geist Book", 450),
    (GEIST.format("latin-ext"), "824f485b5d26e2f2da3c2b236132ece1bc8e4e43373452950bb0e40548b4313f", "ds-geist-book-latin-ext.woff2", "DS Geist Book", 450),
]

# 이름 표의 번호. 저작권(0), 라이선스(13, 14), 만든 이(8, 9, 11, 12)는 그대로 둔다.
FAMILY, STYLE, UNIQUE, FULL, POST_SCRIPT, NOTE = 1, 2, 3, 4, 6, 10
DROPPED = {FAMILY, STYLE, UNIQUE, FULL, 5, POST_SCRIPT, 7, NOTE, 16, 17, 18, 19, 21, 22, 25}


def rename(font, name, source):
    table = font["name"]
    table.names = [one for one in table.names if one.nameID not in DROPPED and one.nameID < 256]
    post_script = name.replace(" ", "")
    for number, text in {
        FAMILY: name,
        STYLE: "Regular",
        UNIQUE: f"{post_script};modified",
        FULL: name,
        5: "Version 1.0",
        POST_SCRIPT: post_script,
        NOTE: f"Modified Version. Made from {Path(source).name} by tools/fonts/derive.py.",
    }.items():
        table.setName(text, number, 3, 1, 0x409)
    if "CFF " in font:
        cff = font["CFF "].cff
        cff.fontNames = [post_script]
        top = cff.topDictIndex[0]
        top.FullName = top.FamilyName = name


def hangul(font):
    options = subset.Options()
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.hinting = True
    options.notdef_outline = True
    options.recalc_timestamp = False
    worker = subset.Subsetter(options)
    kept = {code for low, high in HANGUL for code in range(low, high + 1)}
    worker.populate(unicodes=kept & set(font.getBestCmap()))
    worker.subset(font)


def shapes(font):
    """글자마다의 윤곽과 폭. 부품으로 된 글자는 풀어서 본다. 부품의 이름은 달라질 수 있다."""
    glyphs, out = font.getGlyphSet(), {}
    for code, name in font.getBestCmap().items():
        pen = DecomposingRecordingPen(glyphs)
        glyphs[name].draw(pen)
        out[code] = (pen.value, glyphs[name].width)
    return out


def main():
    packages, out = map(Path, sys.argv[1:3])
    out.mkdir(parents=True, exist_ok=True)
    for source, digest, target, name, weight in JOBS:
        data = (packages / source).read_bytes()
        found = hashlib.sha256(data).hexdigest()
        if found != digest:
            sys.exit(f"원본이 다르다: {source}: {found}")
        font = TTFont(packages / source, recalcTimestamp=False)
        if "fvar" in font:
            font = instancer.instantiateVariableFont(font, {"wght": weight})
        else:
            hangul(font)
        rename(font, name, source)
        font["OS/2"].usWeightClass = weight
        font.flavor = "woff2"
        font.save(out / target)
        if name.startswith("DS Hangul"):
            before, after = shapes(TTFont(packages / source)), shapes(TTFont(out / target))
            if any(before[code] != shape for code, shape in after.items()):
                sys.exit(f"글자의 모양이나 폭이 달라졌다: {target}")
        print(f"{target}: {(out / target).stat().st_size}바이트, 글자 {len(font.getBestCmap())}")


main()
