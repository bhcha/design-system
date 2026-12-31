import assert from "node:assert/strict";

// 원본 추출기는 모르는 선택자에서도 when 일부를 채울 수 있다.
// 확인한 범위 전체가 일치해야 공통 선언으로 올린다.
const app = ':root:is([data-ui-tone="app"], :has([data-ui-tone="app"]))';
const dark = '[data-ui-theme="dark"]';
const page = ':has([data-ui-theme="dark"][data-ui-theme-extent="page"])';
const compact = /^@layer base @media \(min-width: (\d+)px\) and \(pointer: fine\) \[data-ui-density="compact"\]$/;
const scopes = new Map([
  [":root", {}], ["@theme", {}], ["@theme inline", {}],
  [app, { tone: "app" }],
  [app + ", " + app + " [lang]", { tone: "app" }],
  [app + ", " + app + " [data-ui-density]", { tone: "app" }],
  [":root" + page + ", " + dark, { scheme: "dark" }],
  [app + ":is(" + dark + ", " + page + "), " + app + " " + dark, { tone: "app", scheme: "dark" }],
  ['@layer base [data-ui-density="default"]', { density: "default" }],
  ["@layer base [lang]", { language: "*" }],
  ["@layer base :root:lang(ko), [lang]:lang(ko)", { language: "ko" }],
  ["@utility ui-google-mark", { utility: "ui-google-mark" }],
]);

function conditions(scope) {
  const media = compact.exec(scope);
  if (!media) return scopes.get(scope);
  return { density: "compact", minWidth: { value: Number(media[1]), unit: "px" }, pointer: "fine" };
}

function tokenName(name) {
  assert(/^--[\w-]+$/.test(name), "잘못된 토큰 이름 " + name);
  return name.slice(2);
}

function color(raw) {
  if (/^#[\da-f]{6}$/i.test(raw)) {
    return { kind: "color", space: "srgb", channels: raw.slice(1).match(/../g).map(x => parseInt(x, 16)), alpha: 1 };
  }
  const rgba = /^rgba\((\d+), (\d+), (\d+), (0(?:\.\d+)?|1)\)$/.exec(raw);
  if (rgba && rgba.slice(1, 4).every(n => Number(n) <= 255)) {
    return { kind: "color", space: "srgb", channels: rgba.slice(1, 4).map(Number), alpha: Number(rgba[4]) };
  }
  const lch = /^oklch\((\d+(?:\.\d+)?)% (\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)(?: \/ (\d+(?:\.\d+)?)%)?\)$/.exec(raw);
  if (lch && Number(lch[1]) <= 100 && Number(lch[4] ?? 100) <= 100) {
    return { kind: "color", space: "oklch", channels: [lch[1] / 100, Number(lch[2]), Number(lch[3])], alpha: (lch[4] ?? 100) / 100 };
  }
  const mix = /^color-mix\(in (srgb|oklab), (#[\da-fA-F]{6}) (\d+)%, (#[\da-fA-F]{6}|transparent)\)$/.exec(raw);
  if (mix && Number(mix[3]) <= 100) {
    const second = mix[4] === "transparent" ? { kind: "color", space: "srgb", channels: [0, 0, 0], alpha: 0 } : color(mix[4]);
    return { kind: "colorMix", space: mix[1], first: color(mix[2]), second, weight: mix[3] / 100 };
  }
}

function literal(kind, raw, reference) {
  if (kind === "color") return color(raw);
  if (kind === "length" || kind === "duration") {
    const match = /^(-?\d+(?:\.\d+)?)(px|em|rem|ms|s)$/.exec(raw);
    if (match && Number.isFinite(+match[1]) && (kind === "duration") === ["ms", "s"].includes(match[2])) {
      return { kind, value: +match[1], unit: match[2] };
    }
    const sum = /^calc\(var\((--[\w-]+)\) \+ var\((--[\w-]+)\)\)$/.exec(raw);
    if (sum) return { kind: "sum", terms: sum.slice(1).map(reference) };
  }
  if (kind === "fontWeight" && /^\d{1,4}$/.test(raw)) return { kind, value: Number(raw) };
  if (kind === "fontFamily") {
    const families = [];
    for (const entry of raw.split(/,\s*/)) {
      const alias = /^var\((--[\w-]+)\)$/.exec(entry);
      if (alias) families.push(reference(alias[1]));
      else if (/^"[\w -]+"$/.test(entry)) families.push({ family: entry.slice(1, -1) });
      else if (/^(ui-sans-serif|ui-monospace|ui-rounded|sans-serif|monospace|system-ui|-apple-system)$/.test(entry)) families.push({ keyword: entry });
      else if (/^[\w-]+$/.test(entry)) families.push({ family: entry });
      else return;
    }
    return { kind, families };
  }
  if (kind === "easing") {
    const bezier = /^cubic-bezier\((\d+(?:\.\d+)?), (\d+(?:\.\d+)?), (\d+(?:\.\d+)?), (\d+(?:\.\d+)?)\)$/.exec(raw);
    if (bezier) return { kind, cubicBezier: bezier.slice(1).map(Number) };
  }
  if (kind === "shadow") {
    const layers = [];
    for (const layer of raw.split(", ")) {
      const match = /^0 (\d+)px (\d+)px rgb\(0 0 0 \/ (\d+)%\)$/.exec(layer);
      if (!match || Number(match[3]) > 100) return;
      layers.push({ x: 0, y: +match[1], blur: +match[2], unit: "px",
        color: { kind: "color", space: "srgb", channels: [0, 0, 0], alpha: match[3] / 100 } });
    }
    return { kind, layers };
  }
}

export function portableTokens({ tokens, externalTokens = {} }) {
  function reference(key) {
    const name = tokenName(key);
    if (Object.hasOwn(tokens, key)) return { kind: "alias", name };
    assert(Object.hasOwn(externalTokens, key), "정의되지 않은 토큰 " + name);
    return { kind: "external", name };
  }

  return Object.fromEntries(Object.entries(tokens).map(([key, { kind, declarations }]) => {
    const entries = declarations.map(({ selector, atRules = [], raw, refs }) => {
      const scope = [...atRules, selector].filter(Boolean).join(" ").replace(/\s+/g, " ");
      const when = conditions(scope);
      if (!when) return { when: { unknown: true }, value: { kind: "unsupported", reason: "condition" } };
      const alias = /^var\((--[\w-]+)(?:,\s*var\((--[\w-]+)\))?\)$/.exec(raw);
      const value = alias ? reference(alias[1]) : literal(kind, raw, reference);
      if (alias?.[2]) value.fallback = reference(alias[2]);
      return { when: structuredClone(when), value: value ??
        { kind: "unsupported", reason: "expression", references: refs.map(reference) } };
    });
    return [tokenName(key), { kind, declarations: entries, ...(Object.hasOwn(externalTokens, key) && { external: true }) }];
  }));
}

// 밀도·언어·특정 유틸리티 범위를 적용하지 않은 일반 표본의 선언값.
// 조건부 토큰이 이 조합에 없을 때만 별칭의 두 번째 후보를 적용한다.
export function resolveToken(tokens, name, { tone, scheme }) {
  assert(["default", "app"].includes(tone) && ["light", "dark"].includes(scheme), "알 수 없는 톤 또는 명암");
  const context = { tone, scheme };
  function resolve(value, trail) {
    if (value.kind !== "alias") return value;
    const key = value.name;
    assert(Object.hasOwn(tokens, key), "정의되지 않은 토큰 " + key);
    assert(!trail.includes(key), "토큰 순환 " + [...trail, key].join(" → "));
    const token = tokens[key];
    if (token.declarations.some(d => d.when.unknown)) return { kind: "unsupported", reason: "condition" };
    const match = token.declarations.findLast(d => Object.entries(d.when).every(([k, v]) => context[k] === v));
    const result = match ? resolve(match.value, [...trail, key]) :
      { kind: token.external ? "external" : "absent", name: key };
    if (result.kind === "absent" && value.fallback) return resolve(value.fallback, trail);
    return result;
  }
  return resolve({ kind: "alias", name }, []);
}
