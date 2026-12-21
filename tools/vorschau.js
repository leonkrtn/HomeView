#!/usr/bin/env node
// Vorschaubilder der Fakten-Seiten für die Startseite.
// Aufruf bei laufendem Server (npm run build && npm start):  node tools/vorschau.js [http://localhost:3000]
// Ergebnis: public/vorschau/<objekt>.webp (960 × 600). Braucht Playwright und ffmpeg.
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const basis = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const wurzel = path.join(__dirname, "..");
const ziel = path.join(wurzel, "public", "vorschau");

(async () => {
  const ids = fs.readdirSync(path.join(wurzel, "public", "objekte")).filter((d) =>
    fs.existsSync(path.join(wurzel, "public", "objekte", d, "objekt.json"))
  );
  fs.mkdirSync(ziel, { recursive: true });
  const browser = await chromium.launch();
  const seite = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  for (const id of ids) {
    await seite.goto(`${basis}/de/${id}`, { waitUntil: "networkidle" });
    await seite.addStyleTag({ content: ".lade { display: none !important; }" });
    await seite.evaluate(() => document.fonts.ready);
    await seite.waitForTimeout(400);
    const png = path.join(ziel, `${id}.png`);
    await seite.screenshot({ path: png });
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-vf", "scale=960:-1", "-c:v", "libwebp", "-quality", "82", path.join(ziel, `${id}.webp`)]);
    fs.unlinkSync(png);
    console.log("Vorschau:", id);
  }
  await browser.close();
})();
