// Tests der onOffice-Anbindung ohne Netz:  npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { signatur, anfrageKoerper, AKTION } from "../lib/onoffice/client.ts";
import { namenTeilen, adresseAnlegen, aktivitaetAnlegen, notiz, objektSuchen, objektAusOnOffice } from "../lib/onoffice/abbildung.ts";

test("Signatur wie im offiziellen SDK von onOffice (tests/Unit/RequestTest.php)", () => {
  const h = signatur({ token: "mgjIQkNRnaqggVzy9cZW", secret: "yOJobbhGLXdp90XxvxedFhH7073L9U" }, 123456789, "estateCategories", AKTION.holen);
  assert.equal(h, "dsvg3r4AFcQXges0MZ+3auzQVfnEB39pLkKSgmm9Wvg=");
});

test("Anfragekörper: Token, Aktionen, Zeitstempel in Sekunden, Signatur Version 2", () => {
  const k = anfrageKoerper({ token: "t", secret: "s" }, [{ aktion: "lesen", typ: "estate", parameter: { listlimit: 1 } }], 1_700_000_000_500);
  assert.equal(k.token, "t");
  const a = k.request.actions[0];
  assert.equal(a.actionid, AKTION.lesen);
  assert.equal(a.resourcetype, "estate");
  assert.equal(a.resourceid, "");
  assert.equal(a.identifier, "");
  assert.equal(a.timestamp, 1_700_000_000);
  assert.equal(a.hmac_version, 2);
  assert.equal(a.hmac, signatur({ token: "t", secret: "s" }, 1_700_000_000, "estate", AKTION.lesen));
});

test("Namen teilen", () => {
  assert.deepEqual(namenTeilen("Anna Maria  Beispiel"), { Vorname: "Anna Maria", Name: "Beispiel" });
  assert.deepEqual(namenTeilen("Beispiel"), { Vorname: "", Name: "Beispiel" });
});

test("Adresse mit Dublettenprüfung, ohne Überschreiben", () => {
  const a = adresseAnlegen({ name: "Lea Probe", email: "lea@example.com", telefon: null });
  assert.equal(a.typ, "address");
  assert.equal(a.aktion, "anlegen");
  assert.deepEqual(a.parameter, { Vorname: "Lea", Name: "Probe", email: "lea@example.com", checkDuplicate: true, noOverrideByDuplicate: true });
  assert.equal(adresseAnlegen({ name: "X", email: "x@example.com", telefon: "0341 1" }).parameter?.phone, "0341 1");
});

test("Aktivität an Adresse und Objekt", () => {
  const a = aktivitaetAnlegen({ adresseId: 12, objektId: 34, notiz: "n", art: "Besichtigung" });
  assert.equal(a.typ, "agentslog");
  assert.deepEqual(a.parameter, { addressids: [12], actionkind: "Besichtigung", actiontype: null, note: "n", estateid: 34 });
  assert.equal(aktivitaetAnlegen({ adresseId: 1, notiz: "n" }).parameter?.estateid, undefined);
});

test("Notiz mit Zeit in der Zeitzone des Maklers", () => {
  const n = notiz("termin.angefragt", {
    start: "2026-12-23T14:00:00Z", ende: "2026-12-23T15:00:00Z", name: "Lea Probe", email: "lea@example.com",
    telefon: null, nachricht: "Gern nachmittags", objekt_titel: "Gartenwohnung",
  });
  assert.match(n, /^Besichtigung angefragt über HomeView: Mi\., 23\.12\.2026, 15:00 bis 16:00 Uhr/);
  assert.match(n, /Nachricht: Gern nachmittags/);
});

test("Objekt über ID oder externe Objektnummer suchen", () => {
  assert.deepEqual(objektSuchen({ id: 7 })?.parameter?.filter, { Id: [{ op: "=", val: 7 }] });
  assert.deepEqual(objektSuchen({ objektnr: "W-12" })?.parameter?.filter, { objektnr_extern: [{ op: "=", val: "W-12" }] });
  assert.equal(objektSuchen({}), null);
});

test("objekt.json aus einem onOffice-Objekt", () => {
  const o = objektAusOnOffice({ id: "99", elements: {
    objekttitel: "Altbau mit Balkon", vermarktungsart: "miete", kaltmiete: "1180.00", nebenkosten: "210.00",
    strasse: "Musterweg", hausnummer: "3", plz: "04229", ort: "Leipzig", regionaler_zusatz: "Plagwitz",
    wohnflaeche: "97.00", anzahl_zimmer: "2.00", baujahr: "1902", objektnr_extern: "W-12",
    ausstatt_beschr: "Dielen\nBalkon; Aufzug", breitengrad: "51.33", laengengrad: "12.34",
  } }, "altbau");
  assert.equal(o.titel.de, "Altbau mit Balkon");
  assert.deepEqual(o.onoffice, { id: 99, objektnr: "W-12" });
  assert.deepEqual(o.angebot, { art: "miete", kaltmiete: 1180, nebenkosten: 210, heizkosten: undefined, kaution: undefined });
  assert.equal(o.adresse.strasse, "Musterweg 3");
  assert.equal(o.eckdaten.zimmer, 2);
  assert.deepEqual(o.ausstattung.map((x) => x.de), ["Dielen", "Balkon", "Aufzug"]);
  assert.equal(o.lage.lat, 51.33);
});

test("Anfrage und Antwort gegen einen lokalen Server im Format von onOffice", async () => {
  const { createServer } = await import("node:http");
  const { onoffice, onofficeEins } = await import("../lib/onoffice/client.ts");
  const z = { token: "tok", secret: "geheim" };
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const k = JSON.parse(body);
      const results = k.request.actions.map((a: { hmac: string; timestamp: number; resourcetype: string; actionid: string }) => {
        const echt = a.hmac === signatur(z, a.timestamp, a.resourcetype, a.actionid) && k.token === z.token;
        return echt
          ? { actionid: a.actionid, resourcetype: a.resourcetype, status: { errorcode: 0, message: "OK" }, data: { records: [{ id: "4711", type: a.resourcetype, elements: {} }] } }
          : { status: { errorcode: 137, message: "HMAC falsch" }, data: { records: [] } };
      });
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ status: { code: 200, errorcode: 0, message: "OK" }, response: { results } }));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as { port: number };
  try {
    const url = `http://127.0.0.1:${port}/api.php`;
    const [d] = await onofficeEins({ ...z, server: url }, adresseAnlegen({ name: "Lea Probe", email: "lea@example.com", telefon: null }));
    assert.equal(d.id, "4711");
    const [falsch] = await onoffice({ token: "tok", secret: "anders", server: url }, [{ aktion: "lesen", typ: "estate" }]);
    assert.equal(falsch.ok, false);
    assert.equal(falsch.fehlercode, 137);
    await assert.rejects(onofficeEins({ token: "tok", secret: "anders", server: url }, { aktion: "lesen", typ: "estate" }), /HMAC falsch/);
  } finally {
    server.close();
  }
});
