// Prüft die automatisch prüfbaren Regeln aus gestaltung/verboten.md.
// Schlägt ein Test fehl: erst die Liste lesen, dann den Code ändern, nicht den Test.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const wurzel = join(import.meta.dirname, "..");
const lies = (p: string) => readFileSync(join(wurzel, p), "utf8");
const css = lies("app/globals.css");

// Regeln als { Selektor, Inhalt } aus der CSS-Datei, auch innerhalb von @media
function regeln(text: string) {
  const ohneKommentare = text.replace(/\/\*[\s\S]*?\*\//g, "");
  const liste: { selektor: string; inhalt: string }[] = [];
  for (const teil of ohneKommentare.split("}")) {
    const i = teil.lastIndexOf("{");
    if (i < 0) continue;
    liste.push({ selektor: teil.slice(0, i).trim(), inhalt: teil.slice(i + 1) });
  }
  return liste;
}

// Sichtbare Texte: Übersetzungen, Startseite, Objektdaten
function texte() {
  const dateien = ["lib/i18n.ts", "lib/startseite.ts"];
  for (const o of readdirSync(join(wurzel, "public/objekte"))) dateien.push(`public/objekte/${o}/objekt.json`);
  return dateien.map((d) => ({ datei: d, text: lies(d) }));
}

// Regel 5: runde, gefüllte Flächen nur für diese Teile
const RUND_ERLAUBT = [
  /knopf/, /\.haupt/, /schliessen/, /vollbild/,               // Knöpfe
  /img/, /bild/, /film/, /foto/, /logo/,                      // Bilder
  /raumleiste/, /abschluss/, /\.marke(?![\w-])/, /lade-hinweis/, // über dem Video
  /\.blatt(?![\w-])/, /\.overlay/, /termin/,                           // Dialoge
  /\.verwaltung/,                                             // interne Seite, abgeschaltet
  /^\.app[\s.-]/m,                                            // Konto und Verwaltung: Boxen
];

test("keine runden, hinterlegten Info-Blöcke (Regel 1 bis 5)", () => {
  const verstoesse: string[] = [];
  for (const { selektor, inhalt } of regeln(css)) {
    const radius = inhalt.match(/border-radius:\s*([^;]+)/)?.[1].trim();
    const grund = inhalt.match(/background(?:-color)?:\s*([^;]+)/)?.[1].trim();
    if (!radius || !grund) continue;
    if (/^(none|transparent)$/.test(grund)) continue;
    const px = radius === "50%" || radius.includes("999") ? 999 : parseFloat(radius);
    if (!(px > 4) && !radius.startsWith("var(")) continue;
    if (RUND_ERLAUBT.some((r) => r.test(selektor))) continue;
    verstoesse.push(selektor);
  }
  assert.deepEqual(verstoesse, [], "runde Fläche außerhalb der erlaubten Teile, siehe gestaltung/verboten.md");
});

test("keine Verläufe, kein Leuchten, kein Verlaufstext (Regel 8 und 10)", () => {
  assert.doesNotMatch(css, /(linear|radial|conic)-gradient/);
  assert.doesNotMatch(css, /text-shadow/);
  assert.doesNotMatch(css, /background-clip:\s*text/);
});

test("Glas-Effekt nur für Raumleiste und Kopfzeile (Regel 9)", () => {
  const mit = regeln(css).filter((r) => /backdrop-filter/.test(r.inhalt)).map((r) => r.selektor);
  for (const s of mit) assert.match(s, /raumleiste|st-kopf/, `backdrop-filter an ${s}`);
});

test("nichts schwebt beim Darüberfahren hoch (Regel 20)", () => {
  for (const { selektor, inhalt } of regeln(css)) {
    if (!selektor.includes(":hover")) continue;
    assert.doesNotMatch(inhalt, /translateY\(-/, `${selektor} hebt sich beim Darüberfahren`);
  }
});

test("keine Versalien als Schmuck, kein tabular-nums (Regel 14 und 15)", () => {
  assert.doesNotMatch(css, /text-transform:\s*uppercase/);
  assert.doesNotMatch(css, /tabular-nums/);
});

test("Texte ohne Emojis, Geviertstriche und Floskeln (Regel 16, 23, 24)", () => {
  const floskeln = /\b(nahtlos|revolution\w*|innovativ\w*|einzigartig\w*|mühelos\w*|immersiv\w*|im Handumdrehen|Game-?Changer|nächste[ns]? Level|Entdecken Sie|Mehr erfahren|Tauchen Sie ein|seamless\w*|unlock\w*|elevate\w*|effortless\w*)/i;
  const emoji = /\p{Extended_Pictographic}/u;
  for (const { datei, text } of texte()) {
    assert.doesNotMatch(text, /—/, `Geviertstrich in ${datei}`);
    assert.doesNotMatch(text, emoji, `Emoji in ${datei}`);
    assert.doesNotMatch(text, floskeln, `Werbefloskel in ${datei}`);
  }
});

test("kein Ablauf in Schritten, keine Leistungs-Checkliste (Regel 32 und 33)", () => {
  const muster = /\b(in (zwei|drei|vier|fünf|2|3|4|5) (einfachen )?Schritten|in (two|three|four|five|2|3|4|5) (simple |easy )?steps|how it works|so funktioniert|was (in jedem|drin) .*steckt|alles inklusive|what'?s included)/i;
  for (const { datei, text } of texte()) assert.doesNotMatch(text, muster, `Ablauf-Muster in ${datei}`);
  assert.doesNotMatch(lies("app/[lang]/page.tsx"), /st-schritt|<ol/, "nummerierte Schritte auf der Startseite");
});

test("keine Ausrufezeichen in sichtbaren Texten (Regel 26)", () => {
  for (const { datei, text } of texte()) {
    // nur Inhalte von Zeichenketten prüfen, nicht Code wie !==
    const zeichenketten = text.match(/"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g) ?? [];
    for (const z of zeichenketten) assert.ok(!/[A-Za-zÄÖÜäöüß]\s*!/.test(z), `Ausrufezeichen in ${datei}: ${z}`);
  }
});
