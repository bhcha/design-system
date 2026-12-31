/** 캡처 당시에 보관한 두 배포판을 따로 띄운다. 원본 파일은 쓰지 않는다. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { preview } from "vite";

assert(process.argv[2], "catalog:live -- <비교 폴더>");
const root = resolve(process.argv[2]);
const sides = ["before", "after"];

// 정적 웹은 절대 경로로 빌드하므로 각 빌드가 별도의 원점을 갖는다.
async function serve(dir, routes) {
  const server = await preview({
    root: dirname(dir), configFile: false, build: { outDir: basename(dir) },
    preview: { host: "127.0.0.1", port: 0, cors: false },
    plugins: [{
      name: "catalog-preview",
      configurePreviewServer(instance) {
        instance.middlewares.use((req, res, next) => {
          const file = req.url.split("?")[0];
          if (!routes.has(file)) return next();
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          res.end(routes.get(file));
        });
      },
    }],
  });
  return server.resolvedUrls.local[0];
}

function locate() {
  const params = new URLSearchParams(location.search);
  if (!params.has("specimen")) return;
  document.documentElement.dataset.uiTheme = params.get("mode") === "dark" ? "dark" : "light";
  if (params.has("catalog-frame")) return;
  window.addEventListener("load", async () => {
    const find = () => [...document.querySelectorAll("[data-specimen],footer[data-covers]")].find(el => {
      const { specimen, covers, specimenState } = el.dataset;
      return [specimen || covers, specimenState].filter(Boolean).join(" / ") === params.get("specimen");
    });
    // Vite의 모듈 실행이 끝났어도 React의 첫 커밋은 아직일 수 있다.
    const expires = performance.now() + 15000;
    while (!find() && performance.now() < expires) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    await new Promise(resolve => requestAnimationFrame(resolve));
    await document.fonts.ready;
    const target = find();
    if (!target) {
      const message = document.createElement("p");
      message.textContent = "이 빌드에서 선택한 표본을 찾지 못했습니다.";
      document.body.prepend(message);
      return;
    }
    // 보충 목업은 여러 대화 상자가 각각 포커스를 요청한다. 선택한 예제만 남겨
    // 다른 프레임이 나중에 마운트되면서 상위 스크롤을 빼앗지 않게 한다.
    if (location.pathname.endsWith("/supplement/index.html")) {
      for (const node of document.querySelectorAll("[data-specimen]")) {
        if (node !== target) {
          node.inert = true;
          node.hidden = true;
          node.querySelector("iframe")?.remove();
        }
      }
    }
    // scrollIntoView는 비교 화면까지 스크롤해 상단 제목을 가린다. 이 문서 안에서만 이동한다.
    const box = target.getBoundingClientRect();
    const top = scrollY + box.top - Math.max(0, (innerHeight - box.height) / 2);
    window.scrollTo({ top, behavior: "instant" });
    target.setAttribute("data-live-ready", "");
  });
}

const html = (...parts) => readFileSync(join(root, ...parts, "index.html"), "utf8");
const sample = (...parts) => html(...parts).replace("<head>", () => "<head><script>(" + locate.toString() + ")()</script>");
const routes = new Map();
const servers = [];
for (const side of sides) {
  const page = sample(side, "site");
  const base = await serve(join(root, side, "site"), new Map([["/", page], ["/index.html", page]]));
  servers.push('data-' + side + '="' + base + '"');
  routes.set("/" + side + "/supplement/index.html", sample(side, "supplement"));
}
const app = html().replace('id="root"', 'id="root" ' + servers.join(" "));
routes.set("/", app);
routes.set("/index.html", app);
console.log("실물 비교", await serve(root, routes));
