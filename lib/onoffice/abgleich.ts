// Abgleich mit onOffice: Bei jeder Terminanfrage wird der Interessent in onOffice angelegt (mit
// Dublettenprüfung) und eine Aktivität an Adresse und Objekt geschrieben; bei Bestätigung und Absage
// kommt je eine weitere Aktivität dazu. Zugangsdaten je Makler in der Tabelle onoffice_zugang.
// Fehler halten die Buchung nie auf: Sie landen im Log und in onoffice_zugang.letzte_meldung.
import type { Objekt } from "../objekt";
import { dienstClient, supabaseAktiv } from "../termine/supabase";
import { onofficeEins, type Zugang } from "./client";
import { adresseAnlegen, aktivitaetAnlegen, notiz, objektSuchen, type Ereignis, type TerminDaten } from "./abbildung";

interface ZugangZeile {
  makler_id: string;
  token: string;
  secret: string;
  aktiv: boolean;
  aktivitaet_art: string | null;
  aktivitaet_typ: string | null;
  server: string | null;
}

async function ladeZugang(maklerId: string): Promise<ZugangZeile | null> {
  const { data } = await dienstClient().from("onoffice_zugang").select("*").eq("makler_id", maklerId).eq("aktiv", true).maybeSingle();
  return (data as ZugangZeile | null) ?? null;
}

/** ID des Objekts in onOffice: direkt aus der objekt.json oder über die externe Objektnummer. */
async function objektId(z: Zugang, ref: Objekt["onoffice"]): Promise<number | null> {
  if (!ref) return null;
  if (ref.id) return ref.id;
  const suche = objektSuchen(ref);
  if (!suche) return null;
  const [treffer] = await onofficeEins(z, suche);
  return treffer ? Number(treffer.id) || null : null;
}

/**
 * Meldet eine Terminänderung an onOffice, falls der Makler einen Zugang hinterlegt hat.
 * Merkt sich die Adress-ID am Termin, damit Bestätigung und Absage an derselben Adresse landen.
 */
export async function meldeAnOnOffice(
  m: { id: string; zeitzone: string },
  ereignis: Ereignis,
  termin: TerminDaten & { id: string },
  objekt: Objekt | null
) {
  if (!supabaseAktiv()) return;
  const zeile = await ladeZugang(m.id);
  if (!zeile) return;
  const db = dienstClient();
  const z: Zugang = { token: zeile.token, secret: zeile.secret, server: zeile.server ?? undefined };
  try {
    const { data: t } = await db.from("termin").select("onoffice_adresse_id").eq("id", termin.id).single();
    let adresseId = (t?.onoffice_adresse_id as number | null) ?? null;
    if (!adresseId) {
      const [neu] = await onofficeEins(z, adresseAnlegen(termin));
      adresseId = Number(neu?.id) || null;
      if (!adresseId) throw new Error("onOffice hat keine Adress-ID geliefert");
      await db.from("termin").update({ onoffice_adresse_id: adresseId }).eq("id", termin.id);
    }
    const oid = await objektId(z, objekt?.onoffice);
    await onofficeEins(z, aktivitaetAnlegen({
      adresseId,
      objektId: oid,
      notiz: notiz(ereignis, termin, m.zeitzone),
      art: zeile.aktivitaet_art,
      typ: zeile.aktivitaet_typ,
    }));
    await db.from("onoffice_zugang").update({ stand: new Date().toISOString(), letzte_meldung: `${ereignis}: übertragen` }).eq("makler_id", m.id);
  } catch (e) {
    const text = e instanceof Error ? e.message : String(e);
    console.warn("onOffice-Abgleich fehlgeschlagen", m.id, ereignis, text);
    await db.from("onoffice_zugang").update({ stand: new Date().toISOString(), letzte_meldung: `${ereignis}: ${text}`.slice(0, 500) }).eq("makler_id", m.id);
  }
}

/** Verbindung prüfen: liest ein Objekt. Wirft mit der Meldung von onOffice, wenn Token oder Secret falsch sind. */
export async function pruefeVerbindung(z: Zugang) {
  await onofficeEins(z, { aktion: "lesen", typ: "estate", parameter: { data: ["Id"], listlimit: 1 } });
  return true;
}
