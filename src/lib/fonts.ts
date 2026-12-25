import { Geist, Inter, Nunito } from "next/font/google";

/* design.md 의 공개 대체 서체 — Inter(ui-sans-serif 자리) · Nunito(SF Pro Rounded 자리).
   next/font 가 self-host 하고 CSS 변수만 <html> 에 심는다. 실제 font-family 결박은
   globals.css 의 --font-sans · --font-heading 이 한다. 한글은 globals.css 가 불러오는
   Pretendard Variable(npm pretendard)로 떨어진다. 한국어 범위의 제목은 Nunito 를 쓰지 않고
   영문 · 숫자도 Pretendard 가 그린다(design.md 적용 차이 21).

   Geist 는 앱 톤(적용 차이 22)의 영문 · 숫자다. 톤을 켠 화면에서만 받도록 미리 불러오지 않는다.
   한글보다 앞에 서는 대체 글꼴(Arial)은 끈다. Turbopack 은 이 설정을 따르지 않지만 Arial 에 한글이 없어 결과는 같다.

   쓰는 법: <html className={fontVariables}> */
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const nunito = Nunito({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-nunito",
  display: "swap",
});
const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

export const fontVariables = `${inter.variable} ${nunito.variable} ${geist.variable}`;
