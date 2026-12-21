#!/usr/bin/env node
// Flug durch ein 3D-Modell als Video rendern, im Quer- und im Hochformat.
//
//   node tools/modellflug/render.js tools/modellflug/<pfad>.json <ausgabe-ordner>
//
// Schreibt <ausgabe-ordner>/quer.mp4 (3840 x 2160) und hoch.mp4 (1216 x 2160).
// Danach wie bei einem gedrehten Video: tools/frames.sh mit quer.mp4, tools/haltepunkte.py,
// dann tools/modellflug/hoch.sh für die echten Hochformat-Bilder.
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const WURZEL = path.resolve(__dirname, "../..");
const TYPEN = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".wasm": "application/wasm", ".glb": "model/gltf-binary" };

const [pfad, ausgabe] = process.argv.slice(2);
if (!pfad || !ausgabe) { console.error("Aufruf: node tools/modellflug/render.js <pfad.json> <ausgabe-ordner>"); process.exit(1); }
const cfg = JSON.parse(fs.readFileSync(pfad, "utf8"));
fs.mkdirSync(ausgabe, { recursive: true });

// Kleiner Server nur für diesen Lauf: Seite, Modell und three.js aus node_modules
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const datei = path.join(WURZEL, u);
  if (!datei.startsWith(WURZEL) || !fs.existsSync(datei) || fs.statSync(datei).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPEN[path.extname(datei)] ?? "application/octet-stream" });
  fs.createReadStream(datei).pipe(res);
});

(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const basis = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const [art, W, H] of [["quer", 3840, 2160], ["hoch", 1216, 2160]]) {
    const F = cfg.blickwinkel?.[art] ?? (art === "hoch" ? 80 : 55);
    const seite = await browser.newPage({ viewport: { width: W, height: H } });
    seite.on("pageerror", (e) => console.error("Fehler auf der Seite:", e.message));
    await seite.goto(`${basis}/tools/modellflug/flug.html?pfad=${encodeURIComponent(path.relative(WURZEL, path.resolve(pfad)))}`);
    await seite.waitForFunction(() => window.fertig, null, { timeout: 120000 });
    const dauer = await seite.evaluate(() => window.dauer);
    const fps = cfg.fps ?? 12, n = Math.floor(dauer * fps) + 1;
    const ziel = path.join(ausgabe, `${art}.mp4`);
    const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(fps), "-i", "-",
      "-c:v", "libx264", "-crf", "10", "-preset", "medium", "-pix_fmt", "yuv420p", ziel], { stdio: ["pipe", "inherit", "inherit"] });
    const t0 = Date.now();
    for (let i = 0; i < n; i++) {
      await seite.evaluate(([t, W, H, F]) => window.zeig(t, W, H, F), [i / fps, W, H, F]);
      const bild = await seite.screenshot({ type: "png", clip: { x: 0, y: 0, width: W, height: H } });
      if (!ff.stdin.write(bild)) await new Promise((ok) => ff.stdin.once("drain", ok));
      if (i % 60 === 0) console.log(`${art}: ${i}/${n} Bilder, ${Math.round((Date.now() - t0) / 1000)} s`);
    }
    ff.stdin.end();
    await new Promise((ok) => ff.on("close", ok));
    console.log(`${art}: ${ziel}, ${n} Bilder, ${dauer} s`);
    await seite.close();
  }
  await browser.close();
  server.close();
})().catch((e) => { console.error(e); process.exit(1); });
