import { type Objekt, type Sprache, t, euro, zahl, warmmiete } from "@/lib/objekt";
import { woerter } from "@/lib/i18n";

/** Preiszeilen je nach Kauf oder Miete. */
export function preise(o: Objekt, s: Sprache): [string, string][] {
  const w = woerter(s);
  const a = o.angebot;
  const flaeche = o.eckdaten.wohnflaeche;
  if (a.art === "kauf") {
    const z: [string, string][] = [[w.kauf, euro(a.kaufpreis, s)], [w.proQm, euro(Math.round(a.kaufpreis / flaeche), s)]];
    if (a.hausgeld) z.push([w.hausgeld, `${euro(a.hausgeld, s)} ${w.proMonat}`]);
    if (a.provision) z.push([w.provision, t(a.provision, s)]);
    return z;
  }
  const z: [string, string][] = [[w.miete, euro(a.kaltmiete, s)]];
  if (a.nebenkosten) z.push([w.nebenkosten, euro(a.nebenkosten, s)]);
  if (a.heizkosten) z.push([w.heizkosten, euro(a.heizkosten, s)]);
  z.push([w.warmmiete, euro(warmmiete(o), s)]);
  if (a.kaution) z.push([w.kaution, euro(a.kaution, s)]);
  if (a.provision) z.push([w.provision, t(a.provision, s)]);
  return z;
}

/** Eckdaten ohne Preis. */
export function eckdaten(o: Objekt, s: Sprache, alle = false): [string, string][] {
  const w = woerter(s);
  const e = o.eckdaten;
  const z: [string, string][] = [
    [w.wohnflaeche, `${zahl(e.wohnflaeche, s)} m²`],
    [w.zimmer, zahl(e.zimmer, s)],
  ];
  if (e.grundstueck) z.push([w.grundstueck, `${zahl(e.grundstueck, s)} m²`]);
  if (e.etage) z.push([w.etage, t(e.etage, s)]);
  if (e.baujahr) z.push([w.baujahr, String(e.baujahr)]);
  if (e.bezug) z.push([w.bezug, t(e.bezug, s)]);
  if (!alle) return z;
  if (e.heizung) z.push([w.heizung, t(e.heizung, s)]);
  if (e.energie) z.push([w.energie, `${e.energie.klasse} · ${zahl(e.energie.wert, s)} kWh/(m²a) · ${t(e.energie.art, s)}`]);
  if (e.stellplatz) z.push([w.stellplatz, t(e.stellplatz, s)]);
  return z;
}

export function Liste({ zeilen, className }: { zeilen: [string, string][]; className?: string }) {
  return (
    <dl className={`liste ${className ?? ""}`}>
      {zeilen.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Preiskopf({ o, s }: { o: Objekt; s: Sprache }) {
  const w = woerter(s);
  const a = o.angebot;
  return (
    <p className="preis">
      <span className="preis-wert">{euro(a.art === "kauf" ? a.kaufpreis : a.kaltmiete, s)}</span>
      <span className="preis-art">{a.art === "kauf" ? w.kauf : `${w.miete} ${w.proMonat}`}</span>
    </p>
  );
}
