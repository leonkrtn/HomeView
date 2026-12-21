// Einreichungen: ZIP, objekt.json aus dem Formular, Speicher, Anmeldung.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { crc32 } from "node:zlib";
import { zip, zipText } from "../lib/zip.ts";
import { bauePaket, slug } from "../lib/portal/paket.ts";
import { leereDaten, zahlAus, sekundenAus, fehlendes, bereinigeDaten, type Einreichung } from "../lib/portal/typen.ts";
import { pruefeSchluessel } from "../lib/speicher/schluessel.ts";
import { lokal } from "../lib/speicher/lokal.ts";
import type { Speicher } from "../lib/speicher/index.ts";
import { hashePasswort, pruefePasswort, sitzungsToken, liesToken } from "../lib/zugang-kern.ts";

const strom = (b: Uint8Array) => new ReadableStream<Uint8Array>({
  start(c) {
    for (let i = 0; i < b.length; i += 1000) c.enqueue(b.subarray(i, i + 1000));
    c.close();
  },
});

test("ZIP lässt sich mit Python öffnen, Länge und Inhalt stimmen", async () => {
  const gross = new Uint8Array(250_000).map((_, i) => (i * 7) % 256);
  const z = zip([
    zipText("objekt/objekt.json", '{"id":"test","titel":"Küche"}'),
    zipText("objekt/ANLEITUNG.md", "# Überschrift mit Umlaut\n"),
    { name: "objekt/video/test.mp4", groesse: gross.length, crc: crc32(gross), inhalt: async () => strom(gross) },
  ]);
  const bytes = new Uint8Array(await new Response(z.strom).arrayBuffer());
  assert.equal(bytes.length, z.laenge, "angekündigte Länge = echte Länge");
  const ordner = mkdtempSync(join(tmpdir(), "hv-zip-"));
  try {
    const datei = join(ordner, "t.zip");
    writeFileSync(datei, bytes);
    const aus = execFileSync("python3", ["-I", "-c", `
import zipfile, sys, json
z = zipfile.ZipFile(sys.argv[1])
assert z.testzip() is None
print(json.dumps({i.filename: i.file_size for i in z.infolist()}))
print(z.read("objekt/objekt.json").decode())
`, datei]).toString().trim().split("\n");
    assert.deepEqual(JSON.parse(aus[0]), { "objekt/objekt.json": 30, "objekt/ANLEITUNG.md": 26, "objekt/video/test.mp4": 250_000 });
    assert.equal(JSON.parse(aus[1]).titel, "Küche");
  } finally {
    rmSync(ordner, { recursive: true, force: true });
  }
});

test("ZIP bricht ab, wenn eine Datei kürzer ist als angemeldet", async () => {
  const z = zip([{ name: "a.bin", groesse: 10, crc: 0, inhalt: async () => new Uint8Array(5) }]);
  await assert.rejects(new Response(z.strom).arrayBuffer());
});

function beispiel(): Einreichung {
  const d = leereDaten({ ort: "Hamburg", art: "miete", wohnflaeche: "84,5", zimmer: "3" });
  d.titel = "Altbau mit Balkon";
  d.adresse.plz = "22765";
  d.angebot.kaltmiete = "1.450";
  d.angebot.nebenkosten = "220";
  d.ausstattung = "Dielen\n- Balkon\n\nEinbauküche";
  d.geschosse = [{ id: "g-a", name: "Erdgeschoss" }, { id: "g-b", name: "Obergeschoss" }];
  d.raeume = [
    { id: "r-1", name: "Wohnzimmer", geschoss: "g-a", laenge: "5,2", breite: "4", deckenhoehe: "3,1", satz: "Hell", text: "", merkmale: "Stuck\nErker", videoAb: "0:12", videoHalt: "0:15" },
    { id: "r-2", name: "Bad", geschoss: "g-a", laenge: "3", breite: "2", deckenhoehe: "", satz: "", text: "", merkmale: "", videoAb: "", videoHalt: "" },
    { id: "r-3", name: "Bad", geschoss: "g-b", laenge: "2", breite: "2", deckenhoehe: "", satz: "", text: "", merkmale: "", videoAb: "", videoHalt: "" },
  ];
  d.makler = { name: "Anna Probe", firma: "Probe & Partner Immobilien", telefon: "", email: "anna@example.com", website: "https://example.com/expose", akzent: "#224466" };
  return {
    id: "e-0123456789ab", kontoId: "k-0123456789ab", erstellt: "2026-01-01T00:00:00Z", geaendert: "2026-01-01T00:00:00Z", stand: "eingereicht", daten: d,
    dateien: [
      { id: "d-000000000001", art: "video", name: "Rundgang FINAL.MOV", typ: "video/quicktime", groesse: 10, erstellt: "" },
      { id: "d-000000000002", art: "foto", raum: "r-1", name: "IMG_1.jpg", typ: "image/jpeg", groesse: 10, erstellt: "" },
      { id: "d-000000000003", art: "foto", raum: "r-1", name: "IMG_2.HEIC", typ: "", groesse: 10, erstellt: "" },
      { id: "d-000000000004", art: "foto", raum: "r-weg", name: "x.jpg", typ: "image/jpeg", groesse: 10, erstellt: "" },
      { id: "d-000000000005", art: "logo", name: "logo.svg", typ: "image/svg+xml", groesse: 10, erstellt: "" },
      { id: "d-000000000006", art: "unterlage", name: "Grundriss EG.pdf", typ: "application/pdf", groesse: 10, erstellt: "" },
    ],
  };
}

test("objekt.json aus dem Formular ist vollständig und passt zum Format", () => {
  const p = bauePaket(beispiel());
  const o = p.objekt;
  assert.equal(p.id, "altbau-mit-balkon");
  assert.deepEqual(o.titel, { de: "Altbau mit Balkon", en: "" });
  assert.deepEqual(o.angebot, { art: "miete", kaltmiete: 1450, nebenkosten: 220 });
  assert.equal(o.eckdaten.wohnflaeche, 84.5);
  assert.equal(o.eckdaten.zimmer, 3);
  assert.deepEqual(o.ausstattung.map((a) => a.de), ["Dielen", "Balkon", "Einbauküche"]);
  assert.deepEqual(o.geschosse.map((g) => g.id), ["erdgeschoss", "obergeschoss"]);
  assert.deepEqual(o.raeume.map((r) => r.id), ["wohnzimmer", "bad", "bad-2"], "IDs eindeutig");
  assert.deepEqual(o.raeume[0].form, [[0, 0], [5.2, 0], [5.2, 4], [0, 4]]);
  assert.deepEqual(o.raeume[1].form[0], [5.2, 0], "Räume liegen nebeneinander, nicht übereinander");
  assert.deepEqual(o.raeume[2].form[0], [0, 0], "anderes Stockwerk fängt wieder bei 0 an");
  assert.equal(o.raeume[0].von, 12);
  assert.equal(o.raeume[0].halt, 15);
  assert.equal(o.raeume[0].deckenhoehe, 3.1);
  assert.deepEqual(o.raeume[0].merkmale.map((m) => m.de), ["Stuck", "Erker"]);
  assert.deepEqual(o.raeume[0].fotos.map((f) => f.datei), ["fotos/wohnzimmer-1.jpg", "fotos/wohnzimmer-2.heic"]);
  assert.equal(o.makler.logo, "/makler/probe-partner-immobilien.svg");
  assert.equal(o.makler.website, "https://example.com/expose");
  assert.equal(o.akzent, "#224466");
  assert.equal(p.pfade.get("d-000000000001"), "video/altbau-mit-balkon.mov");
  assert.equal(p.pfade.get("d-000000000004"), undefined, "Foto eines gelöschten Raums kommt nicht mit");
  assert.equal(p.pfade.get("d-000000000006"), "unterlagen/grundriss-eg.pdf");
  assert.ok(!JSON.stringify(o).includes("null"), "keine leeren Felder");
  for (const k of ["id", "titel", "kurz", "beschreibung", "adresse", "angebot", "eckdaten", "ausstattung", "geschosse", "raeume", "lage", "makler"])
    assert.ok(k in o, `Feld ${k} fehlt`);
  assert.match(p.anleitung, /tools\/frames\.sh video\/altbau-mit-balkon\.mov public\/objekte\/altbau-mit-balkon 10/);
  assert.match(p.anleitung, /Zeiten im Video fehlen|fehlen die Zeiten/);
});

test("Zahlen und Zeiten aus deutschen Eingaben", () => {
  assert.equal(zahlAus("1.250,50 €"), 1250.5);
  assert.equal(zahlAus("1.450"), 1450);
  assert.equal(zahlAus("84.5"), 84.5);
  assert.equal(zahlAus("84,5 m²"), 84.5);
  assert.equal(zahlAus(""), undefined);
  assert.equal(zahlAus("viel"), undefined);
  assert.equal(sekundenAus("1:05"), 65);
  assert.equal(sekundenAus("42"), 42);
  assert.equal(slug("Straße & Söhne – Büro"), "strasse-soehne-buero");
});

test("vor dem Einreichen: fehlende Angaben werden genannt", () => {
  const e = beispiel();
  const dateien = e.dateien.map((d) => ({ ...d, empfangen: d.groesse }));
  assert.deepEqual(fehlendes(e.daten, dateien), []);
  assert.ok(fehlendes(e.daten, dateien.filter((d) => d.art !== "video")).includes("Video"));
  assert.ok(fehlendes(e.daten, dateien.map((d) => ({ ...d, empfangen: 0 }))).includes("Uploads, die noch nicht fertig sind"));
  assert.ok(fehlendes(leereDaten(), []).length > 5);
});

test("Formulardaten von außen werden bereinigt", () => {
  const d = bereinigeDaten({ titel: 5, raeume: [{ name: "Bad", id: "../böse", extra: "x" }], angebot: { art: "anderes" }, __proto__: { x: 1 } });
  assert.equal(d.titel, "");
  assert.equal(d.angebot.art, "kauf");
  assert.equal(d.raeume[0].name, "Bad");
  assert.match(d.raeume[0].id, /^r-[a-z0-9]+$/);
  assert.ok(!("extra" in d.raeume[0]));
});

test("Speicher-Schlüssel lassen keine fremden Pfade zu", () => {
  for (const s of ["../x", "a/../b", "A/b", "/abs", "a//b", "a/..", ""]) assert.throws(() => pruefeSchluessel(s), Error, s);
  assert.equal(pruefeSchluessel("einreichungen/e-0123456789ab/dateien/d-1.bin"), "einreichungen/e-0123456789ab/dateien/d-1.bin");
});

/** Was jeder Speicher-Treiber können muss. */
async function pruefeSpeicher(sp: Speicher) {
  await sp.schreibeJson("konten/k-1.json", { a: 1 });
  assert.deepEqual(await sp.liesJson("konten/k-1.json"), { a: 1 });
  assert.equal(await sp.liesJson("konten/fehlt.json"), null);
  assert.deepEqual(await sp.liste("konten"), ["konten/k-1.json"]);

  // Gleichzeitige Änderungen gehen nicht verloren
  await sp.schreibeJson("e/e-1/einreichung.json", { n: 0, liste: [] as number[] });
  await Promise.all(Array.from({ length: 10 }, (_, i) =>
    sp.aendereJson<{ n: number; liste: number[] }>("e/e-1/einreichung.json", (x) => x && { n: x.n + 1, liste: [...x.liste, i] })));
  const x = await sp.liesJson<{ n: number; liste: number[] }>("e/e-1/einreichung.json");
  assert.equal(x?.n, 10);
  assert.equal(x?.liste.length, 10);
  assert.equal(await sp.aendereJson("e/fehlt.json", (alt) => alt), null, "fehlt: nichts anlegen");
  assert.deepEqual(await sp.ordner("e"), ["e/e-1"]);

  // Anhängen nur am richtigen Versatz; Größe und CRC führt der Speicher
  assert.deepEqual(await sp.haengeAn("e/e-1/d.bin", new Uint8Array([1, 2]), 0), { ok: true, groesse: 2 });
  assert.deepEqual(await sp.haengeAn("e/e-1/d.bin", new Uint8Array([9]), 0), { ok: false, groesse: 2 }, "doppeltes Stück");
  assert.deepEqual(await sp.haengeAn("e/e-1/d.bin", new Uint8Array([3]), 2), { ok: true, groesse: 3 });
  assert.deepEqual(await sp.stand("e/e-1/d.bin"), { groesse: 3, crc: crc32(new Uint8Array([1, 2, 3])) });
  assert.deepEqual([...new Uint8Array(await new Response(await sp.lies("e/e-1/d.bin")).arrayBuffer())], [1, 2, 3]);
  assert.equal(await sp.stand("e/fehlt.bin"), null);
  assert.equal(await sp.lies("e/fehlt.bin"), null);

  // Zeilen
  await sp.haengeZeileAn("statistik/o/2026-01-01.jsonl", '{"a":1}');
  await sp.haengeZeileAn("statistik/o/2026-01-01.jsonl", '{"a":2}');
  await sp.haengeZeileAn("statistik/o/2026-01-02.jsonl", '{"a":3}');
  assert.deepEqual((await sp.liesZeilen("statistik/o")).sort(), ['{"a":1}', '{"a":2}', '{"a":3}']);

  // Löschen: Schlüssel samt allem darunter
  await sp.loesche("e/e-1");
  assert.equal(await sp.stand("e/e-1/d.bin"), null);
  assert.equal(await sp.liesJson("e/e-1/einreichung.json"), null);
  assert.deepEqual(await sp.ordner("e"), []);
  assert.deepEqual(await sp.liste("konten"), ["konten/k-1.json"]);
}

test("lokaler Speicher erfüllt die Schnittstelle", async () => {
  const ordner = mkdtempSync(join(tmpdir(), "hv-sp-"));
  try {
    await pruefeSpeicher(lokal(ordner));
  } finally {
    rmSync(ordner, { recursive: true, force: true });
  }
});

test("Passwort-Hash und signierte Sitzung", async () => {
  const h = await hashePasswort("ein langes passwort");
  assert.match(h, /^scrypt:16384:8:1:/);
  assert.ok(!h.includes("$"), "kein $ im Hash (.env-Dateien würden es auflösen)");
  assert.equal(await pruefePasswort("ein langes passwort", h), true);
  assert.equal(await pruefePasswort("falsch", h), false);
  assert.equal(await pruefePasswort("x", "kaputt"), false);
  process.env.HOMEVIEW_GEHEIMNIS = "t".repeat(40);
  const t = sitzungsToken({ rolle: "makler", id: "k-0123456789ab", v: 2 });
  assert.equal(liesToken(t.wert)?.id, "k-0123456789ab");
  const [inhalt, sig] = t.wert.split(".");
  const gefaelscht = Buffer.from(JSON.stringify({ rolle: "admin", id: "admin", ablauf: 9e9 })).toString("base64url");
  assert.equal(liesToken(`${gefaelscht}.${sig}`), null, "anderer Inhalt, alte Signatur");
  assert.equal(liesToken(`${inhalt}.x${sig.slice(1)}`), null);
  process.env.HOMEVIEW_GEHEIMNIS = "u".repeat(40);
  assert.equal(liesToken(t.wert), null, "anderes Geheimnis");
});
