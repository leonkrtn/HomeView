// Aus einer Einreichung wird das Paket für den Admin: objekt.json im Format von lib/objekt.ts,
// dazu Video, Fotos, Logo und Unterlagen mit festen Namen und eine ANLEITUNG.md, mit der Claude
// (oder ein Mensch) den Rundgang fertig macht. Reine Funktionen, keine Zugriffe auf den Speicher.
import type { Objekt, Raum, T, Weg, Angebot, Punkt } from "../objekt.ts";
import { zahlAus, sekundenAus, type Einreichung, type Datei, type EinreichungDaten } from "./typen.ts";

export function slug(text: string, ersatz = "objekt") {
  const s = text
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
  return s || ersatz;
}

/** Eindeutige IDs: zweites "bad" wird "bad-2". */
function eindeutig() {
  const vergeben = new Set<string>();
  return (basis: string) => {
    let id = basis, n = 2;
    while (vergeben.has(id)) id = `${basis}-${n++}`;
    vergeben.add(id);
    return id;
  };
}

const T_ = (de: string): T => ({ de: de.trim(), en: "" });
const optT = (de: string) => (de.trim() ? T_(de) : undefined);
const zeilen = (s: string) => s.split(/\r?\n|;/).map((x) => x.trim().replace(/^[-•*]\s*/, "")).filter(Boolean);

const ENDUNG: Record<string, string> = {
  "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "video/x-matroska": "mkv",
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif",
  "image/svg+xml": "svg", "image/avif": "avif", "application/pdf": "pdf",
};
export function endung(d: Pick<Datei, "name" | "typ">) {
  const m = /\.([a-z0-9]{1,5})$/i.exec(d.name);
  return (m?.[1] ?? ENDUNG[d.typ] ?? "bin").toLowerCase();
}

export interface Paket {
  /** Ordnername im ZIP und spätere Adresse des Rundgangs. */
  id: string;
  objekt: Objekt;
  /** Datei-ID → Pfad im ZIP (relativ zum Paketordner). */
  pfade: Map<string, string>;
  /** Was beim Fertigmachen noch zu tun ist (Anleitung). */
  offen: string[];
  anleitung: string;
}

/** Ein Rechteck aus Länge × Breite, versetzt um x (Räume liegen erst nebeneinander). */
function rechteck(x: number, l: number, b: number): Punkt[] {
  const r = (n: number) => Math.round(n * 100) / 100;
  return [[r(x), 0], [r(x + l), 0], [r(x + l), r(b)], [r(x), r(b)]];
}

export function bauePaket(e: Einreichung, objektId?: string): Paket {
  const d = e.daten;
  const id = objektId ?? slug(d.titel || [d.adresse.ort, d.adresse.stadtteil].filter(Boolean).join(" "), e.id);
  const offen: string[] = [];
  const pfade = new Map<string, string>();

  // Stockwerke
  const gId = eindeutig();
  const geschossIds = new Map<string, string>();
  const geschosse = d.geschosse.filter((g) => g.name.trim()).map((g) => {
    const neu = gId(slug(g.name, "geschoss"));
    geschossIds.set(g.id, neu);
    return { id: neu, name: T_(g.name) };
  });
  const ersterGeschoss = geschosse[0]?.id ?? "eg";
  if (geschosse.length === 0) geschosse.push({ id: "eg", name: { de: "Erdgeschoss", en: "Ground floor" } });

  // Räume: erst nebeneinander je Stockwerk, die echte Lage kommt aus dem Grundriss
  const rId = eindeutig();
  const x = new Map<string, number>();
  const raumIds = new Map<string, string>();
  let zeitenFehlen = false;
  const raeume: Raum[] = d.raeume.map((r, i) => {
    const id = rId(slug(r.name, `raum-${i + 1}`));
    raumIds.set(r.id, id);
    const g = geschossIds.get(r.geschoss) ?? ersterGeschoss;
    const l = zahlAus(r.laenge) ?? 3, b = zahlAus(r.breite) ?? 3;
    const x0 = x.get(g) ?? 0;
    x.set(g, x0 + l);
    let von = sekundenAus(r.videoAb), halt = sekundenAus(r.videoHalt);
    if (von === undefined || halt === undefined) zeitenFehlen = true;
    von ??= i * 10;
    halt ??= von + 3;
    if (halt < von) halt = von;
    const raum: Raum = {
      id,
      name: T_(r.name),
      geschoss: g,
      von,
      halt,
      form: rechteck(x0, l, b),
      satz: T_(r.satz),
      text: T_(r.text),
      merkmale: zeilen(r.merkmale).map(T_),
      fotos: [],
    };
    const h = zahlAus(r.deckenhoehe);
    if (h) raum.deckenhoehe = h;
    return raum;
  });
  if (zeitenFehlen) offen.push("Für einige Räume fehlen die Zeiten im Video (`von`, `halt`). Sie stehen vorläufig im Abstand von 10 Sekunden in der objekt.json und müssen aus dem Video bestimmt werden.");
  if (raeume.length > 1) offen.push("Die Räume liegen in `form` vorläufig nebeneinander. Nach dem Grundriss (Ordner `unterlagen/`, sonst nach Angaben des Maklers) richtig anordnen, damit die Gesamtansicht einen echten Grundriss zeigt.");

  const nebenraeume = d.nebenraeume.filter((n) => n.name.trim()).map((n) => {
    const g = geschossIds.get(n.geschoss) ?? ersterGeschoss;
    const l = zahlAus(n.laenge) ?? 2, b = zahlAus(n.breite) ?? 2;
    const x0 = x.get(g) ?? 0;
    x.set(g, x0 + l);
    return { name: T_(n.name), geschoss: g, form: rechteck(x0, l, b) };
  });

  // Dateien: feste, sprechende Namen
  const videos = e.dateien.filter((f) => f.art === "video");
  videos.forEach((f, i) => pfade.set(f.id, `video/${id}${i ? `-${i + 1}` : ""}.${endung(f)}`));
  const zaehler = new Map<string, number>();
  for (const f of e.dateien.filter((f) => f.art === "foto")) {
    const raum = raeume.find((r) => r.id === raumIds.get(f.raum ?? ""));
    if (!raum) continue;
    const n = (zaehler.get(raum.id) ?? 0) + 1;
    zaehler.set(raum.id, n);
    const p = `fotos/${raum.id}-${n}.${endung(f)}`;
    pfade.set(f.id, p);
    raum.fotos.push({ datei: p, alt: { de: `${raum.name.de}, Foto ${n}`, en: "" } });
  }
  const firma = d.makler.firma.trim() || d.makler.name.trim();
  const maklerId = slug(firma || "makler", "makler");
  let logo: string | undefined, foto: string | undefined;
  const logoDatei = e.dateien.find((f) => f.art === "logo");
  if (logoDatei) { pfade.set(logoDatei.id, `makler/${maklerId}.${endung(logoDatei)}`); logo = `/makler/${maklerId}.${endung(logoDatei)}`; }
  const portrait = e.dateien.find((f) => f.art === "portrait");
  if (portrait) { pfade.set(portrait.id, `makler/${maklerId}-foto.${endung(portrait)}`); foto = `/makler/${maklerId}-foto.${endung(portrait)}`; }
  const unterlagen = eindeutig();
  for (const f of e.dateien.filter((f) => f.art === "unterlage")) {
    const basis = slug(f.name.replace(/\.[^.]+$/, ""), "unterlage");
    pfade.set(f.id, `unterlagen/${unterlagen(basis)}.${endung(f)}`);
  }

  // Angebot
  const a = d.angebot;
  const angebot: Angebot = a.art === "kauf"
    ? stripLeer({ art: "kauf", kaufpreis: zahlAus(a.kaufpreis) ?? 0, hausgeld: zahlAus(a.hausgeld), provision: optT(a.provision) })
    : stripLeer({
        art: "miete", kaltmiete: zahlAus(a.kaltmiete) ?? 0, nebenkosten: zahlAus(a.nebenkosten), heizkosten: zahlAus(a.heizkosten),
        kaution: zahlAus(a.kaution), provision: optT(a.provision),
      });

  const ek = d.eckdaten;
  const energie = ek.energieKlasse.trim() && zahlAus(ek.energieWert) !== undefined
    ? { klasse: ek.energieKlasse.trim().toUpperCase(), wert: zahlAus(ek.energieWert)!, art: T_(ek.energieArt || "Verbrauchsausweis") }
    : undefined;

  const wege: Weg[] = d.lage.wege
    .filter((w) => w.ziel.trim() && zahlAus(w.minuten) !== undefined)
    .map((w) => ({ ziel: T_(w.ziel), minuten: zahlAus(w.minuten)!, art: w.art }));

  const akzent = /^#[0-9a-f]{6}$/i.test(d.makler.akzent.trim()) ? d.makler.akzent.trim() : undefined;

  const objekt: Objekt = stripLeer({
    id,
    akzent,
    titel: T_(d.titel),
    kurz: T_(d.kurz),
    beschreibung: T_(d.beschreibung),
    adresse: stripLeer({ strasse: d.adresse.strasse.trim() || undefined, plz: d.adresse.plz.trim(), ort: d.adresse.ort.trim(), stadtteil: d.adresse.stadtteil.trim() || undefined }),
    angebot,
    eckdaten: stripLeer({
      wohnflaeche: zahlAus(ek.wohnflaeche) ?? 0,
      grundstueck: zahlAus(ek.grundstueck),
      zimmer: zahlAus(ek.zimmer) ?? 0,
      baujahr: zahlAus(ek.baujahr),
      etage: optT(ek.etage),
      bezug: optT(ek.bezug),
      heizung: optT(ek.heizung),
      energie,
      stellplatz: optT(ek.stellplatz),
    }),
    ausstattung: zeilen(d.ausstattung).map(T_),
    geschosse,
    raeume,
    nebenraeume: nebenraeume.length ? nebenraeume : undefined,
    lage: { lat: 0, lng: 0, radius: 400, text: T_(d.lage.text), wege },
    makler: stripLeer({
      id: maklerId,
      name: d.makler.name.trim(),
      firma: d.makler.firma.trim() || undefined,
      telefon: d.makler.telefon.trim() || undefined,
      email: d.makler.email.trim() || undefined,
      foto,
      logo,
      website: d.makler.website.trim() || undefined,
    }),
    onoffice: d.onofficeNr.trim() ? { objektnr: d.onofficeNr.trim() } : undefined,
  });

  offen.push("`lage.lat` und `lage.lng` aus der Adresse bestimmen (stehen auf 0).");
  offen.push("Englische Texte ergänzen: Alle Felder `en` sind leer, die Seite zeigt bis dahin den deutschen Text.");
  if (!videos.length) offen.push("Es liegt kein Video bei.");
  if (!logo) offen.push("Kein Logo hochgeladen: Der Rundgang zeigt dann den Firmennamen als Text.");

  return { id, objekt, pfade, offen, anleitung: anleitung(e, id, objekt, pfade, offen) };
}

/** Felder mit undefined weglassen, damit objekt.json sauber bleibt. */
function stripLeer<X extends object>(o: X): X {
  for (const k of Object.keys(o) as (keyof X)[]) if (o[k] === undefined) delete o[k];
  return o;
}

function anleitung(e: Einreichung, id: string, o: Objekt, pfade: Map<string, string>, offen: string[]) {
  const d: EinreichungDaten = e.daten;
  const video = [...e.dateien].find((f) => f.art === "video");
  const videoPfad = video ? pfade.get(video.id) : undefined;
  const fotos = e.dateien.filter((f) => f.art === "foto" && pfade.has(f.id)).length;
  const unterlagen = e.dateien.filter((f) => f.art === "unterlage").map((f) => `- \`${pfade.get(f.id)}\` (${f.name})`);
  const zeilen = [
    `# Neuer Rundgang: ${o.titel.de || id}`,
    "",
    `Eingereicht von ${d.makler.name || "?"}${d.makler.firma ? `, ${d.makler.firma}` : ""}${e.eingereicht ? ` am ${e.eingereicht.slice(0, 10)}` : ""}.`,
    `Einreichung ${e.id}. ${o.raeume.length} ${o.raeume.length === 1 ? "Raum" : "Räume"}, ${fotos} ${fotos === 1 ? "Foto" : "Fotos"}.`,
    "",
    "## Inhalt",
    "",
    "- `objekt.json`: fertige Daten im Format von `lib/objekt.ts` (Texte deutsch, `en` leer).",
    videoPfad ? `- \`${videoPfad}\`: Video der Wohnung (${video!.name}).` : "- Kein Video.",
    "- `fotos/`: Raumfotos, Name = Raum-ID und Nummer, so wie in objekt.json eingetragen.",
    "- `makler/`: Logo und Foto des Ansprechpartners, falls hochgeladen.",
    unterlagen.length ? "- `unterlagen/`: Grundriss und weitere Unterlagen:" : "- `unterlagen/`: keine.",
    ...unterlagen,
    "- `einreichung.json`: alle Eingaben aus dem Formular, unverändert.",
    "",
    "## Fertig machen (im Repository HomeView)",
    "",
    `1. Ordner \`public/objekte/${id}/\` anlegen, \`objekt.json\` und \`fotos/\` hineinkopieren.`,
    "   Fotos am besten als WebP mit etwa 1800 px Breite speichern und die Endung in",
    "   `objekt.json` anpassen.",
    "2. Logo (und Foto) aus `makler/` nach `public/makler/` kopieren. Die Pfade in",
    "   `objekt.json` (`makler.logo`, `makler.foto`) zeigen schon dorthin.",
    videoPfad
      ? `3. Einzelbilder erzeugen: \`tools/frames.sh ${videoPfad} public/objekte/${id} 10\``
      : "3. Einzelbilder erzeugen, sobald das Video da ist: `tools/frames.sh <video> public/objekte/" + id + " 10`",
    "4. Zeiten der Räume prüfen (`von`, `halt` in Sekunden) und die Standbilder suchen lassen:",
    `   \`python3 tools/haltepunkte.py ${videoPfad ?? "<video>"} public/objekte/${id}\``,
    "5. Offene Punkte unten erledigen.",
    "6. `npm test` und `npm run build`, dann den Rundgang unter `/de/" + id + "` ansehen.",
    "7. In der Admin-Verwaltung die Einreichung auf „Online“ setzen und die ID `" + id + "` eintragen.",
    "   Dann sieht der Makler den Link und die Zahlen in seinem Konto.",
    "",
    "## Offen",
    "",
    ...offen.map((x) => `- ${x}`),
  ];
  if (d.raeume.some((r) => r.videoAb || r.videoHalt)) {
    zeilen.push("", "## Zeiten im Video laut Makler", "");
    d.raeume.forEach((r, i) => zeilen.push(`- ${o.raeume[i]?.id ?? r.name}: ab ${r.videoAb || "?"}, stehen bei ${r.videoHalt || "?"}`));
  }
  if (d.hinweise.trim()) zeilen.push("", "## Hinweise des Maklers", "", d.hinweise.trim());
  return zeilen.join("\n") + "\n";
}
