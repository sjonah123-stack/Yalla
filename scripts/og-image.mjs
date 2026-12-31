// Renders public/og-image.png (1200×630, the link-preview image) from the app's own palette and
// bundled fonts. Run by hand after a rebrand: `node scripts/og-image.mjs` (needs Playwright's
// Chromium on the machine; it is not a project dependency).
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const pub = new URL("../public/", import.meta.url);
const font = (f) =>
  `data:font/woff2;base64,${readFileSync(new URL(`fonts/${f}`, pub)).toString("base64")}`;

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:"Frank Ruhl Libre";font-weight:900;src:url("${font("FrankRuhlLibre-900-hebrew.woff2")}")}
@font-face{font-family:"Frank Ruhl Libre";font-weight:900;src:url("${font("FrankRuhlLibre-900-latin.woff2")}");unicode-range:U+0000-00FF}
@font-face{font-family:"Assistant";font-weight:200 800;src:url("${font("Assistant-var-latin.woff2")}")}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:linear-gradient(180deg,#331538 0%,#4a2352 100%);color:#f8eedf;
  font-family:"Assistant",sans-serif;padding:72px 84px;display:flex;flex-direction:column;position:relative;overflow:hidden}
.wm{font-family:"Frank Ruhl Libre",serif;font-weight:900;font-size:230px;line-height:.9;direction:rtl;text-align:left}
.wm i{font-style:normal;color:#f07358}
.tag{margin-top:34px;font-size:58px;font-weight:700;line-height:1.15}
.sub{margin-top:auto;font-size:30px;font-weight:600;opacity:.85}
.roots{position:absolute;right:84px;top:104px;display:grid;grid-template-columns:repeat(3,112px);gap:18px;direction:rtl}
.roots b{height:112px;border-radius:30px;display:flex;align-items:center;justify-content:center;
  font-family:"Frank Ruhl Libre",serif;font-weight:900;font-size:76px;line-height:1;padding-bottom:6px}
.c{background:#f07358;color:#2a1630;box-shadow:0 10px 0 #b5452f}
.g{background:#e2b04a;color:#2a1630;box-shadow:0 10px 0 #b8852a}
.p{background:#fcf8f0;color:#2a1630;box-shadow:0 10px 0 #e1d3b8}
</style><body>
<div class="wm" lang="he">יאללה<i>.</i></div>
<div class="tag">Learn Hebrew from its roots.</div>
<div class="sub">A free trainer for shorashim · yalla-roots.web.app</div>
<div class="roots" lang="he"><b class="c">כ</b><b class="p">ת</b><b class="g">ב</b></div>
</body>`;

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  deviceScaleFactor: 1,
});
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: fileURLToPath(new URL("og-image.png", pub)) });
await browser.close();
