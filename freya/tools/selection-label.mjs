// 공통 선택 장면의 p-4, gap-2. 포커스 링 바깥의 글씨만 배경과의 대비로 가중한다.
// 실제 픽셀 좌표의 중심은 정수 인덱스 + 0.5다. 얇은 획의 안티앨리어싱도 포함한다.
function center({ data, info: { width, height } }, controlWidth) {
  const left = 16 + controlWidth + 8;
  let ink = 0, sx = 0, sy = 0;
  for (let y = 0; y < height; y++) {
    for (let x = left; x < width; x++) {
      const at = (y * width + x) * 3;
      // LCD 가장자리에서 한 채널만 진한 픽셀이 과대평가되지 않게 RGB 거리로 잰다.
      const weight = Math.hypot(
        data[at] - data[0],
        data[at + 1] - data[1],
        data[at + 2] - data[2],
      );
      ink += weight;
      sx += (x + 0.5) * weight;
      sy += (y + 0.5) * weight;
    }
  }
  return ink > 0 ? { x: sx / ink, y: sy / ink } : null;
}

export function verifySelectionLabel(file, web, native, control) {
  const react = center(web, control.width);
  const freya = center(native, control.width);
  const mid = 16 + control.height / 2;
  if (!react || !freya) return [{ file, key: "선택 글자 누락", react, freya }];
  // 두 렌더러에서 함께 어긋나도 실패한다. 공통 표본의 한글은 중심보다 조금 위에 놓인다.
  if (Math.abs(react.y - mid) > 1 || Math.abs(freya.y - mid) > 1 ||
      Math.abs(react.y - freya.y) > 0.5 || Math.abs(react.x - freya.x) > 0.5)
    return [{ file, key: "선택 글자 정렬", mid, react, freya }];
  return [];
}
