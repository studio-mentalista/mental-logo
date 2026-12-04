// ===========================================================================
// > npm run screenshot — the README's image
// ===========================================================================
//
//   assets/screenshot.png    the editor — the logo on white, with its Pane
//                            panel — in a Chrome window, transparent margin
//
// The real editor/index.html on the real build (dist/), in headless Chrome,
// with fixed settings and connections so the image only changes when the
// rendering or the editor does. Pane itself loads from cdn.mentalista.com. A headless browser has no
// toolbar, so the capture is laid out in a Chrome window drawn here, in
// Chrome's dark theme — the same window as mental-sdk-api-key-injector's.

import http from "node:http";
import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = path.join(ROOT, "assets", "screenshot.png");
const SCALE = 2;
const PAGE = { width: 1280, height: 800 }; // tall enough for the whole panel
const URL_SHOWN = "localhost:8888/logo/editor/";

// The logo as drawn on the page: white background, light grey marks.
const LOGO = {
  backgroundColor: "#FFFFFF",
  color: "#E4E4E4",
  alternateColor: "#FFFFFF",
  coordinates: [
    { p1: "0,1", p2: "2,4", orientation: 0 },
    { p1: "1,0", p2: "3,3", orientation: 1 },
    { p1: "3,1", p2: "1,4", orientation: 0 },
    { p1: "2,0", p2: "0,3", orientation: 1 },
    { p1: "1,2", p2: "2,2", orientation: 0 },
    { p1: "0,2", p2: "1,1", orientation: 1 },
    { p1: "3,2", p2: "1,3", orientation: 0 },
  ],
};

if (!existsSync(path.join(ROOT, "dist", "background.min.js")))
  throw new Error("dist/ not found — run `npm run build` first.");

// The official Mentalista mark (mental-icon), as the editor's favicon carries it.
const favicon = /<link rel="icon"[^>]*href="([^"]+)"/.exec(readFileSync(path.join(ROOT, "editor", "index.html"), "utf8"))?.[1];
if (!favicon) throw new Error("No favicon found in editor/index.html");

// --- the editor, served on localhost ---------------------------------------------

const server = http.createServer(async (req, res) => {
  const name = new URL(req.url, "http://x").pathname;
  const files = { "/editor/": ["editor/index.html", "text/html"] };
  if (name.startsWith("/dist/")) files[name] = [path.join("dist", path.basename(name)), "text/javascript"];
  if (!files[name]) return res.writeHead(404).end();
  try {
    const [file, type] = files[name];
    res.writeHead(200, { "content-type": type }).end(await readFile(path.join(ROOT, file)));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "localhost", resolve));

// Playwright's own Chromium when installed, else the system's Chrome.
const browser = await chromium.launch().catch(() => chromium.launch({ channel: "chrome" }));
try {
  const context = await browser.newContext({ deviceScaleFactor: SCALE, locale: "en-US" });

  // --- the page ------------------------------------------------------------------
  const page = await context.newPage();
  await page.setViewportSize(PAGE);
  await page.goto(`http://localhost:${server.address().port}/editor/`);
  await page.waitForFunction(() => window.logo?.gap.col > 0 && window.pane);
  await page.evaluate((logo) => {
    window.logo.load({ config: logo, coordinates: logo.coordinates });
    window.logo.update({ dash: Infinity }); // fully drawn, no animation
    window.pane.refresh();
  }, LOGO);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const title = await page.title();
  const pageShot = await page.screenshot();

  // --- laid out in a Chrome window -------------------------------------------------
  // Chrome's dark theme, measured off a real capture: tab strip #1f2020 (39px),
  // active tab and toolbar #3c3c3c (46px), omnibox #282828 (34px), text #e3e3e3,
  // icons #c7c7c7.
  const png = (buffer) => `data:image/png;base64,${buffer.toString("base64")}`;

  // Material icon paths, 24×24 viewBox
  const ICONS = {
    back: "M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z",
    forward: "M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z",
    reload:
      "M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z",
    tune: "M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z",
    star: "M22 9.24l-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z",
    puzzle:
      "M20.5 11H19V7c0-1.1-.9-2-2-2h-4V3.5C13 2.12 11.88 1 10.5 1S8 2.12 8 3.5V5H4c-1.1 0-1.99.9-1.99 2v3.8H3.5c1.49 0 2.7 1.21 2.7 2.7s-1.21 2.7-2.7 2.7H2V20c0 1.1.9 2 2 2h3.8v-1.5c0-1.49 1.21-2.7 2.7-2.7 1.49 0 2.7 1.21 2.7 2.7V22H17c1.1 0 2-.9 2-2v-4h1.5c1.38 0 2.5-1.12 2.5-2.5S21.88 11 20.5 11z",
    more: "M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z",
    close: "M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
    add: "M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z",
    down: "M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z",
    person:
      "M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z",
  };
  const svg = (name, size = 20, color = "#c7c7c7") =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}"><path d="${ICONS[name]}"/></svg>`;

  const frame = await context.newPage();
  await frame.setViewportSize({ width: PAGE.width + 160, height: PAGE.height + 260 });
  await frame.setContent(`<!doctype html>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 60px 80px; background: transparent;
         font: 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
  .window { position: relative; width: ${PAGE.width}px; border-radius: 10px; background: #fff;
            box-shadow: 0 30px 70px rgba(0,0,0,.30), 0 8px 20px rgba(0,0,0,.18), 0 0 0 1px rgba(0,0,0,.45); }

  /* tab strip */
  .tabs { position: relative; height: 39px; background: #1f2020; border-radius: 10px 10px 0 0;
          display: flex; align-items: flex-end; padding-left: 78px; }
  .lights { position: absolute; left: 14px; top: 13px; display: flex; gap: 8px; }
  .lights i { width: 12px; height: 12px; border-radius: 50%; display: block; }
  .tab { position: relative; width: 236px; height: 33px; background: #3c3c3c; border-radius: 8px 8px 0 0;
         display: flex; align-items: center; gap: 8px; padding: 0 10px 0 12px; color: #e3e3e3; }
  .tab::before, .tab::after { content: ""; position: absolute; bottom: 0; width: 8px; height: 8px; }
  .tab::before { left: -8px; background: radial-gradient(circle at 0 0, transparent 8px, #3c3c3c 8.5px); }
  .tab::after { right: -8px; background: radial-gradient(circle at 100% 0, transparent 8px, #3c3c3c 8.5px); }
  .tab span { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 12.5px; }
  .tab img { width: 16px; height: 16px; flex: none; }
  .tab svg, .newtab svg { flex: none; }
  .newtab { margin: 0 0 5px 14px; height: 28px; width: 28px; display: flex; align-items: center; justify-content: center; }
  .tabsearch { position: absolute; right: 8px; top: 6px; width: 28px; height: 26px; border-radius: 7px;
               background: #2b2c2c; display: flex; align-items: center; justify-content: center; }

  /* toolbar */
  .toolbar { height: 46px; background: #3c3c3c; display: flex; align-items: center; gap: 6px;
             padding: 0 10px; border-bottom: 1px solid #454746; }
  .btn { width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; border-radius: 50%; flex: none; }
  .btn.dim svg { opacity: .4; }
  .omnibox { flex: 1; height: 34px; border-radius: 17px; background: #282828; margin: 0 6px;
             display: flex; align-items: center; gap: 10px; padding: 0 8px 0 12px; color: #e3e3e3; font-size: 14px; }
  .omnibox .url { flex: 1; letter-spacing: .1px; }
  .sep { width: 1px; height: 20px; background: #5a5a5a; margin: 0 6px; }
  .avatar { width: 26px; height: 26px; border-radius: 50%; background: #7cacf8; display: flex; align-items: center; justify-content: center; }

  .page { display: block; width: ${PAGE.width}px; height: ${PAGE.height}px; border-radius: 0 0 10px 10px; }
</style>
<div class="window">
  <div class="tabs">
    <span class="lights"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i></span>
    <div class="tab"><img src="${favicon}" alt=""><span>${title}</span>${svg("close", 16)}</div>
    <div class="newtab">${svg("add", 20)}</div>
    <div class="tabsearch">${svg("down", 18)}</div>
  </div>
  <div class="toolbar">
    <span class="btn">${svg("back")}</span>
    <span class="btn dim">${svg("forward")}</span>
    <span class="btn">${svg("reload")}</span>
    <div class="omnibox">${svg("tune", 18)}<span class="url">${URL_SHOWN}</span>${svg("star", 20)}</div>
    <span class="btn">${svg("puzzle", 20)}</span>
    <span class="sep"></span>
    <span class="btn"><span class="avatar">${svg("person", 18, "#1f1f1f")}</span></span>
    <span class="btn">${svg("more")}</span>
  </div>
  <img class="page" src="${png(pageShot)}" alt="">
</div>`);
  await frame.locator(".window").evaluate((el) => Promise.all([...el.querySelectorAll("img")].map((i) => i.decode())));
  const box = await frame.locator(".window").boundingBox();
  const clip = { x: box.x - 60, y: box.y - 45, width: box.width + 120, height: box.height + 110 };
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, await frame.screenshot({ omitBackground: true, clip }));
  console.log(`  ✓ ${path.relative(ROOT, OUT)}`);
} finally {
  await browser.close();
  server.close();
}
