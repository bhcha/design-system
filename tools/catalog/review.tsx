/* eslint-disable @next/next/no-img-element -- file://에서 로컬 캡처를 원래 해상도로 검토한다. */
import { useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { ArrowLeftRight, CheckCircle2, ChevronLeft, ChevronRight, Columns2, Layers, Maximize2, Moon, Sun } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { SearchInput } from "@/components/ui/search-input";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import "./preview.css";

type Prop = { type: string; required: boolean; default?: unknown; expression?: string; source: string };
type Props = Record<string, Prop>;
type Component = { id: string; file: string; line: number; props: Props; inherited: string[]; branches: Props[];
  composes: string[]; typeDependencies: unknown[] };
type Binding = { utility: string; token: string; when: Record<string, string>; source: string };
type Declaration = { raw: string; when: Record<string, string>; source: string; refs: string[]; selector?: string };
type Catalog = {
  components: Component[]; sharedProps: Record<string, Props>;
  specs: Record<string, { text: string }>;
  files: Record<string, { bindings: Binding[]; runtimeValues: { name: string; use: string }[] }>;
  tokens: Record<string, { declarations: Declaration[] }>;
  coverage: Record<string, Record<string, { name: string; state: string; mode: string }[]>>;
};
type Frame = { image: string; width: number; height: number; slots: number; overflow?: number;
  subject?: { x: number; y: number; width: number; height: number } };
type Pair = { before?: Frame; after?: Frame; status: string; style: boolean; structure: boolean; pixels: number; layout: boolean; mask?: string };
type Scene = { name: string; kind: string; items: string[]; ids: string[]; profiles: Record<string, Pair> };
type Report = { before: { commit: string }; after: { commit: string }; scenes: Scene[]; catalog: Catalog; previous?: Catalog;
  summary: Record<string, number>; differences: string[] };
const data = (window as Window & typeof globalThis & { catalogReview: Report }).catalogReview;
const root = document.getElementById("root")!;
const ids = [...new Set([...data.catalog.components, ...(data.previous?.components ?? [])].map(c => c.id))].sort();
const changed = (scene: Scene) => Object.values(scene.profiles).some(p => p.status !== "same");
const versions = { before: data.before.commit.slice(0, 7), after: data.after.commit.slice(0, 7) };
const labels = { side: "나란히", overlay: "겹쳐 보기", diff: "차이", before: "변경 전", after: "변경 후" };
type Mode = keyof typeof labels;
const tag = (id: string) => id.split("/")[1] ?? id;
const duplicated = new Set(ids.filter((id, i) => ids.findIndex(other => tag(other) === tag(id)) !== i).map(tag));
const display = (id: string) => duplicated.has(tag(id)) ? tag(id) + " · " + id.split("/")[0] : tag(id);
const conditions = (o: Record<string,string>) => Object.entries(o).map(([k,v]) => k + "=" + v).join(" · ");
const status = { same: "일치", changed: "변경", added: "추가", removed: "삭제" } as Record<string,string>;

function Choice({ selected, children, onClick }: { selected: boolean; children: ReactNode; onClick: () => void }) {
  return <Button size="sm" variant={selected ? "default" : "ghost"} aria-pressed={selected} onClick={onClick}>{children}</Button>;
}

function Fields({ props }: { props: Props }) {
  return <Table>
    <TableHeader><TableRow>{["속성", "필수", "타입", "기본값"].map(t => <TableHead key={t}>{t}</TableHead>)}</TableRow></TableHeader>
    <TableBody>{Object.entries(props).map(([k, p]) => <TableRow key={k}>
      <TableCell className="font-medium" title={p.source}>{k}</TableCell>
      <TableCell>{p.required ? "필수" : "선택"}</TableCell>
      <TableCell className="max-w-sm whitespace-normal break-all font-mono text-xs">{p.type}</TableCell>
      <TableCell className="min-w-24 max-w-xs whitespace-normal break-all">{p.expression ? "정적 해석 보류 · " + p.expression :
        p.default === undefined ? "선언 없음" : JSON.stringify(p.default)}</TableCell>
    </TableRow>)}</TableBody>
  </Table>;
}

function Properties({ api, component: c }: { api: Catalog; component: Component }) {
  const [search, setSearch] = useState("");
  const filter = (props: Props) => Object.fromEntries(Object.entries(props).filter(([k]) => k.toLowerCase().includes(search.toLowerCase())));
  const inherited = Object.assign({}, ...c.inherited.map(g => api.sharedProps[g])) as Props;
  return <div className="grid min-w-0 gap-4">
    <SearchInput label="속성 찾기" labelHidden placeholder="속성 이름 검색" value={search} onChange={e => setSearch(e.target.value)}/>
    <div className="min-w-0"><h3 className="font-semibold">공개 속성 · {Object.keys(c.props).length}</h3>
      <Fields props={filter(c.props)}/></div>
    {c.branches.map((b, i) => <details key={i}><summary>유니언 분기 {i + 1} · 공통 속성에서 달라지는 값</summary><Fields props={filter(b)}/></details>)}
    {!!c.inherited.length && <details open={!!search}><summary>React 공통 상속 · {Object.keys(inherited).length}</summary><Fields props={filter(inherited)}/></details>}
    {c.typeDependencies?.length > 0 && <details><summary>참조하는 타입 선언</summary>
      <pre className="mt-3 whitespace-pre-wrap break-all text-xs">{JSON.stringify(c.typeDependencies, null, 2)}</pre></details>}
  </div>;
}

function Tokens({ api, file }: { api: Catalog; file: string }) {
  const [search, setSearch] = useState("");
  const [all, setAll] = useState(false);
  const { bindings, runtimeValues } = api.files[file];
  const names = new Set(bindings.map(b => b.token));
  for (const name of names) for (const d of api.tokens[name]?.declarations ?? []) {
    for (const ref of d.refs) if (api.tokens[ref]) names.add(ref);
  }
  const list = (all ? Object.keys(api.tokens) : [...names]).sort().filter(n =>
    (n + " " + bindings.filter(b => b.token === n).map(b => b.utility).join(" ")).toLowerCase().includes(search.toLowerCase()));
  return <div className="grid min-w-0 gap-4">
    <p className="text-sm text-muted-foreground">같은 파일의 정적 클래스와 별칭을 추적합니다. 조건에 따라 실제 적용값이 달라집니다.</p>
    <div className="flex flex-wrap items-center gap-2">
      <Choice selected={!all} onClick={() => setAll(false)}>이 파일 {names.size}</Choice>
      <Choice selected={all} onClick={() => setAll(true)}>전체 {Object.keys(api.tokens).length}</Choice>
      <SearchInput className="min-w-0 flex-1" label="토큰 검색" labelHidden placeholder="토큰 또는 클래스" value={search} onChange={e => setSearch(e.target.value)}/>
    </div>
    {!!runtimeValues.length && <details><summary>실행 중 계산되는 변수 · {runtimeValues.length}</summary>
      {runtimeValues.map((v,i) => <p key={i} className="font-mono text-sm">{v.name} · {v.use}</p>)}</details>}
    {list.map(n => <div key={n} className="grid gap-2">
      <Separator/><h3 className="mt-2 font-mono font-semibold">{n}</h3>
      {bindings.filter(b => b.token === n).map((b,i) => <p key={i} className="break-all text-xs text-muted-foreground" title={b.source}>{b.utility} {conditions(b.when)}</p>)}
      {api.tokens[n].declarations.map((d,i) => <p key={i} className="break-all text-sm" title={d.source}>
        <span className="mr-3 text-muted-foreground">{conditions(d.when) || d.selector || "기본"}</span><code>{d.raw}</code></p>)}
    </div>)}
    {!list.length && <p>일치하는 토큰이 없습니다.</p>}
  </div>;
}

const sides = ["before", "after"] as const;
function Picture({ pair, mode }: { pair: Pair; mode: Mode }) {
  const [full, setFull] = useState(false);
  const [position, setPosition] = useState(50);
  const overlay = mode === "overlay" && pair.before && pair.after;
  const max = Math.max(pair.before?.width ?? 0, pair.after?.width ?? 0);
  const height = Math.max(pair.before?.height ?? 0, pair.after?.height ?? 0);
  return <div className="grid min-w-0 gap-3">
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <Badge variant={pair.status === "same" ? "secondary" : "outline"}>
        {pair.status === "same" && <CheckCircle2/>}{status[pair.status]}
      </Badge>
      {pair.before && pair.after && <span className="text-muted-foreground">
        {pair.pixels.toLocaleString()} px 차이 · 배치 {pair.layout ? "변경" : "동일"} · 스타일 {pair.style ? "변경" : "동일"} · 구성 {pair.structure ? "변경" : "동일"}
      </span>}
      <Button variant="outline" size="sm" className="ml-auto" aria-pressed={full} onClick={() => setFull(!full)}>
        <Maximize2/>{full ? "폭에 맞추기" : "원본 크기"}
      </Button>
    </div>
    {overlay || mode === "diff" ? <div className="grid min-w-0 gap-3">
      <div className="overflow-auto rounded-lg border bg-muted p-3">
        <div className="relative mx-auto" style={{ width: max, aspectRatio: max + "/" + height, maxWidth: full ? undefined : "100%" }}>
          {sides.map(side => {
            const f = pair[side];
            if (!f || (mode === "diff" && side === "before" && pair.after)) return null;
            return <div key={side} className="absolute inset-0 bg-muted"
              style={{ clipPath: overlay && side === "after" ? "inset(0 0 0 " + position + "%)" : undefined }}>
              <img alt={labels[side]} src={f.image} style={{ width: 100 * f.width / max + "%" }}/>
            </div>;
          })}
          {overlay && <div className="absolute inset-y-0 border-l-2 border-primary" style={{ left: position + "%" }}/>}
          {mode === "diff" && pair.mask && <img alt="다른 픽셀" className="absolute inset-0 w-full" src={pair.mask}/>}
        </div>
      </div>
      {overlay ? <div className="flex items-center gap-4 text-sm whitespace-nowrap">
        변경 전<Slider value={[position]} onValueChange={v => setPosition(Array.isArray(v) ? v[0] : v)} getAriaLabel={() => "비교 경계"}/>변경 후
      </div> : <p className="text-sm text-muted-foreground">{pair.mask ? "다른 픽셀을 붉은색으로 표시했습니다." :
        pair.before && pair.after ? "모든 픽셀이 같습니다." : "한쪽에만 존재하는 표본입니다."}</p>}
    </div> : <div className={"grid min-w-0 gap-4 " + (mode === "side" ? "md:grid-cols-2" : "grid-cols-1")}>
      {sides.filter(side => mode !== "before" && mode !== "after" || side === mode).map(side => {
        const f = pair[side];
        return <figure key={side} className="grid min-w-0 content-start gap-2">
          <figcaption className="flex flex-wrap items-center gap-2 text-sm font-medium">
            {labels[side]}<span className="font-mono text-xs text-muted-foreground">{versions[side]}</span>
            {f && <span className="ml-auto text-xs tabular-nums text-muted-foreground">{f.width} × {f.height}</span>}
          </figcaption>
          {f?.subject && <span className="text-xs text-muted-foreground tabular-nums">
            대상 너비 {f.subject.width}px · 왼쪽 {f.subject.x}px · 오른쪽 {f.width - f.subject.x - f.subject.width}px
          </span>}
          <div className="overflow-auto rounded-lg border bg-muted p-3">
            {f ? <img className="mx-auto" alt={labels[side]} src={f.image} width={f.width} height={f.height}
              style={{ maxWidth: full ? "none" : "100%" }}/> : "해당 표본 없음"}
          </div>
        </figure>;
      })}
    </div>}
  </div>;
}


function Live({ scene, pair, dark, narrow }: { scene: Scene; pair: Pair; dark: boolean; narrow: boolean }) {
  return <div className="grid min-w-0 gap-3">
    <p className="text-sm text-muted-foreground">두 빌드를 각각 조작할 수 있습니다. ‘창에 맞춤’은 아래 영역의 너비를 사용합니다. 조작 내용은 캡처 결과에 반영되지 않습니다.</p>
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      {sides.map(side => {
        const url = new URL(scene.kind === "site" ? root.dataset[side]! : side + "/supplement/index.html", location.href);
        url.searchParams.set("specimen", scene.name);
        url.searchParams.set("mode", dark ? "dark" : "light");
        return <div className="grid min-w-0 content-start gap-2" key={side}>
          <div className="flex items-center gap-3 text-sm">
            {labels[side]}<span className="font-mono text-xs text-muted-foreground">{versions[side]}</span>
            {pair[side] && <a className="ml-auto underline" href={url.href} target="_blank" rel="noreferrer">새 창에서 열기</a>}
          </div>
          {pair[side] ? <div className="overflow-auto rounded-lg border">
            <iframe className="mx-auto block h-96" width={narrow ? 320 : "100%"} title={labels[side] + " 직접 조작"}
              key={url.href + narrow} src={url.href}/>
          </div> : "해당 표본 없음"}
        </div>;
      })}
    </div>
  </div>;
}

const tabs = ["화면 비교", "속성", "토큰", "사용 기준"];
const names: Record<string, string> = { direct: "직접 사용", composed: "내부 합성", slot: "슬롯 전달" };
function origin(s: Scene, id: string) {
  if (s.kind === "states") return "조작 상태";
  const prefix = s.kind === "site" ? "기본" : "보충";
  if (id === "*") return prefix;
  const entry = s.kind === "site" ? "catalog" : "supplement";
  for (const api of [data.catalog, data.previous]) {
    const use = api?.coverage[id]?.[entry].find(u => [u.name, u.state].filter(Boolean).join(" / ") === s.name);
    if (use) return prefix + " · " + names[use.mode];
  }
  return "관련 표본";
}
function related(id: string) {
  if (id === "*") return data.scenes;
  const connected = data.scenes.filter(s => s.ids.includes(id));
  const own = (s: Scene) => s.items.includes(id.split("/")[0]);
  return [
    ...connected.filter(own),
    ...connected.filter(s => !own(s)),
    ...data.scenes.filter(s => !s.ids.includes(id) && s.items.includes(id.split("/")[0])),
  ];
}
const readId = () => {
  const key = location.hash.slice(1);
  if (!key && root.dataset.mode === "changes") return "*";
  return ids.includes(key) || key === "*" ? key : ids.includes("button/Button") ? "button/Button" : "*";
};
const changedScenes = data.scenes.filter(changed);
const total = data.summary;
const modes = ["side", "overlay", "diff", "before", "after"] as const;
function changedProfile(scene?: Scene) {
  return Object.entries(scene?.profiles ?? {}).find(([, p]) => p.status !== "same")?.[0] ?? "";
}
function Review({ id, filtered }: { id: string; filtered: boolean }) {
  const all = related(id);
  const first = filtered ? all.find(changed) : undefined;
  const [mode, setMode] = useState<Mode>(root.dataset.mode === "before" ? "before" : root.dataset.mode === "after" ? "after" : "side");
  const [live, setLive] = useState(false);
  const [tab, setTab] = useState(0);
  const [narrow, setNarrow] = useState(() => changedProfile(first).startsWith("320"));
  const [dark, setDark] = useState(() => changedProfile(first).endsWith("dark"));
  const [only, setOnly] = useState(filtered);
  const [prev, setPrev] = useState(mode === "before");
  const api = prev && data.previous ? data.previous : data.catalog;
  const c = api.components.find(item => item.id === id);
  const family = id.split("/")[0];
  const list = only ? all.filter(changed) : all;
  const [index, setIndex] = useState(() => !only && id === "button/Button" ?
    Math.max(0, all.findIndex(s => s.name.startsWith("button.tsx / default"))) : 0);
  const scene = list[index];
  const profile = (narrow ? "320" : "1280") + (dark ? "-dark" : "-light");
  const interactive = !!root.dataset.before && scene && scene.kind !== "states";
  const pair = scene && (scene.profiles.states ?? scene.profiles[profile]);
  const select = (i: number, filter = only) => {
    setIndex(i);
    if (filter) {
      const target = changedProfile(all.filter(changed)[i]);
      setNarrow(target.startsWith("320"));
      setDark(target.endsWith("dark"));
    }
    document.querySelector("main")?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  };
  return <main data-component={id} className="min-w-0 flex-1 overflow-x-clip md:overflow-y-auto">
    <div className="mx-auto grid max-w-screen-2xl min-w-0 gap-6 p-4 md:p-6 lg:p-8">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div className="grid min-w-0 gap-1">
          <h1 className="text-2xl font-semibold tracking-tight break-all">{id === "*" ? "전체 표본" : tag(id)}</h1>
          <p className="break-all font-mono text-xs text-muted-foreground">{id === "*" ?
            data.scenes.length + "개 표본 및 조작 상태" : c ? c.file + "#" + c.line : "선택한 버전에 없음"}</p>
        </div>
        {id !== "*" && <nav aria-label="검토 항목" className="flex flex-wrap gap-1">
          {tabs.map((t,i) => <Choice key={t} selected={i === tab} onClick={() => setTab(i)}>{t}</Choice>)}
        </nav>}
      </div>
      {tab > 0 ? <>
        {data.previous && <div className="flex gap-2">
          {sides.map(k => <Choice key={k} selected={prev === (k === "before")} onClick={() => setPrev(k === "before")}>{labels[k]}</Choice>)}
        </div>}
        {!c ? <p>이 버전에 없는 컴포넌트입니다.</p> : tab === 1 ? <Properties api={api} component={c}/> :
          tab === 2 ? <Tokens api={api} file={c.file}/> : <>
            {!!c.composes.length && <div className="flex flex-wrap items-center gap-3 text-sm">함께 쓰는 컴포넌트
              {c.composes.map(k => <a className="underline" key={k} href={"#" + k}>{display(k)}</a>)}</div>}
            <pre className="font-sans text-sm leading-relaxed whitespace-pre-wrap break-all">{api.specs[family]?.text}</pre>
          </>}
      </> : <>
        <Card className="min-w-0">
          <CardContent className="grid min-w-0 gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1">
                {modes.map(m => <Choice key={m} selected={!(interactive && live) && mode === m} onClick={() => { setLive(false); setMode(m); }}>
                  {m === "side" && <Columns2/>}{m === "overlay" && <Layers/>}{labels[m]}
                </Choice>)}
                {interactive && <Choice selected={live} onClick={() => setLive(true)}>직접 조작</Choice>}
              </div>
              {scene && scene.kind !== "states" && <div className="flex flex-wrap items-center gap-1">
                <Choice selected={!narrow} onClick={() => setNarrow(false)}>{live && interactive ? "창에 맞춤" : "1280 px"}</Choice>
                <Choice selected={narrow} onClick={() => setNarrow(true)}>320 px</Choice>
                <Separator orientation="vertical" className="mx-1 h-4"/>
                <Choice selected={!dark} onClick={() => setDark(false)}><Sun/>밝게</Choice>
                <Choice selected={dark} onClick={() => setDark(true)}><Moon/>어둡게</Choice>
              </div>}
            </div>
            <Separator/>
            {scene && <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1 basis-64">
                <p className="mb-1 text-xs text-muted-foreground">{origin(scene, id)}</p>
                <h2 className="text-sm font-semibold break-words">{scene.name}</h2>
              </div>
              <div className="flex items-center gap-2 text-sm tabular-nums">
                <Button aria-label="이전 표본" variant="outline" size="icon-sm" disabled={!index} onClick={() => select(index-1)}><ChevronLeft/></Button>
                {index+1} / {list.length}
                <Button aria-label="다음 표본" variant="outline" size="icon-sm" disabled={index+1 >= list.length} onClick={() => select(index+1)}><ChevronRight/></Button>
              </div>
            </div>}
            {pair && live && interactive ? <Live scene={scene} pair={pair} dark={dark} narrow={narrow}/> : pair ? <Picture pair={pair} mode={mode}/> : <p className="py-6 text-center text-sm text-muted-foreground">
              {scene ? "이 조건에 기록된 이미지가 없습니다." : "변경된 화면이 없습니다."}
            </p>}
          </CardContent>
        </Card>
        <section className="grid min-w-0 gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">표본 목록 <span className="text-muted-foreground">{list.length}</span></h2>
            <Choice selected={only} onClick={() => { setOnly(!only); select(0, !only); }}>달라진 화면만 {all.filter(changed).length}</Choice>
          </div>
          <Separator/>
          <div className="grid min-w-0 gap-1">
            {list.map((s,i) => <Button key={s.kind + s.name} variant={index === i ? "secondary" : "ghost"}
              className="h-auto w-full min-w-0 justify-start gap-3 py-2 text-left whitespace-normal" onClick={() => select(i)}>
              <span className="text-xs tabular-nums text-muted-foreground">{String(i+1).padStart(2,"0")}</span>
              <span className="min-w-0 flex-1 break-all">{s.name}</span>
              <span className="hidden text-xs text-muted-foreground lg:inline">{origin(s,id)}</span>
              {changed(s) && <Badge>변경</Badge>}
            </Button>)}
          </div>
        </section>
      </>}
    </div>
  </main>;
}

function App() {
  const [id, setId] = useState(readId);
  const [search, setSearch] = useState("");
  const [only, setOnly] = useState(root.dataset.mode === "changes");
  useEffect(() => {
    const select = () => setId(readId());
    window.addEventListener("hashchange", select);
    return () => window.removeEventListener("hashchange", select);
  }, []);
  useEffect(() => {
    document.querySelector('nav [aria-current="page"]')?.scrollIntoView({ block: "nearest" });
  }, [id]);
  const result = ids.filter(key => key.toLowerCase().includes(search.trim().toLowerCase()) && (!only || related(key).some(changed)));
  const navigate = (key: string) => { window.location.hash = key; };
  const same = total.pairs - total.changed;
  const count = total.pairs + total.added + total.removed;
  return <div className="flex min-h-dvh flex-col bg-background text-foreground md:h-dvh">
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-4 py-3 md:px-6">
      <div className="flex flex-wrap items-center gap-3">
        <ArrowLeftRight className="size-5"/><strong className="font-semibold">디자인 시스템 비교</strong>
        <span className="text-sm text-muted-foreground">{versions.before} → {versions.after}</span>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="flex items-center gap-1">{same === count && <CheckCircle2 className="size-4"/>}
          화면 {same.toLocaleString()} / {count.toLocaleString()} 일치</span>
        <Badge variant="secondary">계약 변경 {data.differences.length}</Badge>
      </div>
    </header>
    {data.differences.length > 0 && <details className="max-h-44 shrink-0 overflow-auto border-b px-6 py-3 text-sm">
      <summary>계약 변경 내역</summary>
      {data.differences.map(d => <p key={d} className="font-mono break-all">{d}</p>)}
    </details>}
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <aside className="flex min-w-0 shrink-0 flex-col gap-3 border-b bg-muted/30 p-4 md:w-64 md:border-r md:border-b-0 md:pb-0">
        <div className="flex items-center justify-between gap-1">
          <h2 className="text-sm font-semibold">컴포넌트 {result.length}</h2>
          <Choice selected={only} onClick={() => {
            if (!only && !related(id).some(changed)) navigate("*");
            setOnly(!only);
          }}>화면 변경 {changedScenes.length}</Choice>
        </div>
        <SearchInput label="컴포넌트 찾기" labelHidden placeholder="컴포넌트 검색" value={search}
          onChange={e => setSearch(e.target.value)} onKeyDown={e => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing && result.length) navigate(result[0]);
          }}/>
        <NativeSelect aria-label="컴포넌트 선택" className="w-full min-w-0 md:hidden" value={id} onChange={e => navigate(e.target.value)}>
          <NativeSelectOption value="*">전체 표본</NativeSelectOption>
          {id !== "*" && !result.includes(id) && <NativeSelectOption value={id}>{display(id)}</NativeSelectOption>}
          {result.map(k => <NativeSelectOption key={k} value={k}>{display(k)}</NativeSelectOption>)}
        </NativeSelect>
        <nav className="hidden min-h-0 flex-1 flex-col gap-1 overflow-y-auto pb-4 md:flex" aria-label="컴포넌트 목록">
          {["*", ...result].map(k => <Button key={k} variant={id === k ? "default" : "ghost"} size="sm" title={k}
            className="w-full shrink-0 justify-start" aria-current={id === k ? "page" : undefined} onClick={() => navigate(k)}>
            <span className="truncate">{k === "*" ? "전체 표본" : display(k)}</span>
            {k === "*" && <span className="ml-auto tabular-nums">{data.scenes.length}</span>}
          </Button>)}
          {result.length === 0 && <p className="text-sm text-muted-foreground">해당 컴포넌트가 없습니다.</p>}
        </nav>
      </aside>
      <Review key={id + "/" + only} id={id} filtered={only}/>
    </div>
  </div>;
}

createRoot(root).render(<App/>);
