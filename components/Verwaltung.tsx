"use client";
// Verwaltung für Makler: Anmeldung per E-Mail-Link, Termine, Sprechzeiten, Sperrzeiten, Schnittstellen.
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY;

interface Makler {
  id: string; slug: string; name: string; email: string; firma: string | null; zeitzone: string;
  termin_dauer_min: number; puffer_min: number; vorlauf_std: number; tage_voraus: number;
  feed_token: string; webhook_url: string | null; webhook_secret: string; ics_import_url: string | null; ics_import_stand: string | null;
}
interface Termin { id: string; objekt_id: string; objekt_titel: string; start: string; ende: string; status: string; name: string; email: string; telefon: string | null; nachricht: string | null }
interface Regel { id: string; wochentag: number; von: string; bis: string }
interface Sperre { id: string; start: string; ende: string; grund: string | null }

const TAGE = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
const STATUS: Record<string, string> = { angefragt: "angefragt", bestaetigt: "bestätigt", abgesagt: "abgesagt" };

export default function Verwaltung() {
  const sb = useMemo<SupabaseClient | null>(() => (URL_ && KEY ? createClient(URL_, KEY) : null), []);
  const [sitzung, setSitzung] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [gesendet, setGesendet] = useState(false);
  const [m, setM] = useState<Makler | null>(null);
  const [termine, setTermine] = useState<Termin[]>([]);
  const [regeln, setRegeln] = useState<Regel[]>([]);
  const [sperren, setSperren] = useState<Sperre[]>([]);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [kein, setKein] = useState(false);

  useEffect(() => {
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setSitzung(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSitzung(s));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  const laden = useCallback(async () => {
    if (!sb || !sitzung) return;
    const { data: mk } = await sb.from("makler").select("*").maybeSingle();
    if (!mk) { setKein(true); return; }
    setM(mk as Makler);
    const seit = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const [t, r, s] = await Promise.all([
      sb.from("termin").select("*").gte("start", seit).order("start"),
      sb.from("verfuegbarkeit").select("*").order("wochentag").order("von"),
      sb.from("sperrzeit").select("*").gte("ende", new Date().toISOString()).order("start"),
    ]);
    setTermine((t.data ?? []) as Termin[]);
    setRegeln((r.data ?? []) as Regel[]);
    setSperren((s.data ?? []) as Sperre[]);
  }, [sb, sitzung]);

  useEffect(() => { laden(); }, [laden]);

  if (!sb) {
    return (
      <div className="hinweis">
        <p><strong>Supabase ist noch nicht verbunden.</strong> Die Rundgänge laufen bis dahin im Demo-Modus: Termine lassen sich auswählen, werden aber nicht gespeichert.</p>
        <p>Einrichtung: Migration aus <code>supabase/migrations</code> einspielen, dann in Vercel <code>NEXT_PUBLIC_SUPABASE_URL</code>, <code>NEXT_PUBLIC_SUPABASE_KEY</code> und <code>SUPABASE_SECRET_KEY</code> setzen. Details stehen in der README.</p>
      </div>
    );
  }

  if (!sitzung) {
    return (
      <form
        className="reihe"
        onSubmit={async (e) => {
          e.preventDefault();
          const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.href, shouldCreateUser: true } });
          if (error) setMeldung(error.message);
          else setGesendet(true);
        }}
      >
        {gesendet ? (
          <p>Der Anmeldelink ist unterwegs an {email}.</p>
        ) : (
          <>
            <label>E-Mail <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <button className="knopf" type="submit">Anmeldelink schicken</button>
          </>
        )}
        {meldung && <p className="fehler">{meldung}</p>}
      </form>
    );
  }

  if (kein) {
    return (
      <div className="hinweis">
        <p>Für {sitzung.user.email} ist kein Makler-Eintrag hinterlegt. Ein Administrator legt ihn in der Tabelle <code>makler</code> mit dieser E-Mail an; beim nächsten Anmelden wird das Konto verknüpft.</p>
        <button className="knopf" onClick={() => sb.auth.signOut()}>Abmelden</button>
      </div>
    );
  }
  if (!m) return <p>Lädt …</p>;

  const zeit = (iso: string) => new Date(iso).toLocaleString("de-DE", { timeZone: m.zeitzone, weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const feed = `${location.origin}/api/kalender/${m.feed_token}.ics`;

  async function status(id: string, s: string) {
    const r = await fetch(`/api/verwaltung/termine/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", authorization: `Bearer ${sitzung!.access_token}` },
      body: JSON.stringify({ status: s }),
    });
    setMeldung(r.ok ? `Termin ${STATUS[s]}.` : "Ändern fehlgeschlagen.");
    laden();
  }

  async function speichern(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const leer = (k: string) => ((f.get(k) as string) || "").trim() || null;
    const { error } = await sb!.from("makler").update({
      name: f.get("name"),
      firma: leer("firma"),
      termin_dauer_min: +f.get("dauer")!,
      puffer_min: +f.get("puffer")!,
      vorlauf_std: +f.get("vorlauf")!,
      tage_voraus: +f.get("tage")!,
      webhook_url: leer("webhook"),
      ics_import_url: leer("ics"),
    }).eq("id", m!.id);
    setMeldung(error ? `Fehler: ${error.message}` : "Gespeichert.");
    laden();
  }

  return (
    <>
      <div className="reihe" style={{ justifyContent: "space-between" }}>
        <p>Angemeldet als <strong>{m.name}</strong> ({m.email}), Kennung <code>{m.slug}</code></p>
        <button className="knopf" onClick={() => sb.auth.signOut()}>Abmelden</button>
      </div>
      {meldung && <p className="hinweis" role="status">{meldung}</p>}

      <h2>Termine</h2>
      {termine.length === 0 ? <p className="leise">Noch keine Termine.</p> : (
        <table>
          <thead><tr><th>Zeit</th><th>Objekt</th><th>Interessent</th><th>Nachricht</th><th>Status</th><th /></tr></thead>
          <tbody>
            {termine.map((t) => (
              <tr key={t.id} style={{ opacity: t.status === "abgesagt" ? 0.5 : 1 }}>
                <td className="zahl">{zeit(t.start)}</td>
                <td>{t.objekt_titel}</td>
                <td>{t.name}<br /><a href={`mailto:${t.email}`}>{t.email}</a>{t.telefon && <><br />{t.telefon}</>}</td>
                <td>{t.nachricht}</td>
                <td>{STATUS[t.status]}</td>
                <td className="reihe">
                  {t.status !== "bestaetigt" && t.status !== "abgesagt" && <button className="knopf" onClick={() => status(t.id, "bestaetigt")}>Bestätigen</button>}
                  {t.status !== "abgesagt" && <button className="knopf" onClick={() => status(t.id, "abgesagt")}>Absagen</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2>Sprechzeiten</h2>
      <table>
        <tbody>
          {regeln.map((r) => (
            <tr key={r.id}>
              <td>{TAGE[r.wochentag]}</td>
              <td className="zahl">{r.von.slice(0, 5)} bis {r.bis.slice(0, 5)}</td>
              <td><button className="knopf" onClick={async () => { await sb.from("verfuegbarkeit").delete().eq("id", r.id); laden(); }}>Entfernen</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <form className="reihe" style={{ marginTop: 10 }} onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const { error } = await sb.from("verfuegbarkeit").insert({ makler_id: m.id, wochentag: +f.get("tag")!, von: f.get("von"), bis: f.get("bis") });
        setMeldung(error ? `Fehler: ${error.message}` : "Sprechzeit hinzugefügt.");
        laden();
      }}>
        <select name="tag" defaultValue="1">{TAGE.map((t, i) => <option key={i} value={i}>{t}</option>)}</select>
        <input type="time" name="von" defaultValue="10:00" required />
        <input type="time" name="bis" defaultValue="18:00" required />
        <button className="knopf" type="submit">Hinzufügen</button>
      </form>

      <h2>Gesperrte Zeiten</h2>
      <table>
        <tbody>
          {sperren.map((s) => (
            <tr key={s.id}>
              <td className="zahl">{zeit(s.start)} bis {zeit(s.ende)}</td>
              <td>{s.grund}</td>
              <td><button className="knopf" onClick={async () => { await sb.from("sperrzeit").delete().eq("id", s.id); laden(); }}>Entfernen</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <form className="reihe" style={{ marginTop: 10 }} onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const { error } = await sb.from("sperrzeit").insert({
          makler_id: m.id,
          start: new Date(f.get("start") as string).toISOString(),
          ende: new Date(f.get("ende") as string).toISOString(),
          grund: (f.get("grund") as string) || null,
        });
        setMeldung(error ? `Fehler: ${error.message}` : "Sperrzeit eingetragen.");
        laden();
      }}>
        <input type="datetime-local" name="start" required />
        <input type="datetime-local" name="ende" required />
        <input name="grund" placeholder="Grund (optional)" />
        <button className="knopf" type="submit">Sperren</button>
      </form>

      <h2>Einstellungen</h2>
      <form onSubmit={speichern} style={{ display: "grid", gap: 10, maxWidth: 640 }}>
        <label>Name <input name="name" defaultValue={m.name} required /></label>
        <label>Firma <input name="firma" defaultValue={m.firma ?? ""} /></label>
        <div className="reihe">
          <label>Dauer (Min.) <input name="dauer" type="number" min={10} max={240} defaultValue={m.termin_dauer_min} /></label>
          <label>Puffer (Min.) <input name="puffer" type="number" min={0} max={120} defaultValue={m.puffer_min} /></label>
          <label>Vorlauf (Std.) <input name="vorlauf" type="number" min={0} max={336} defaultValue={m.vorlauf_std} /></label>
          <label>Tage im Voraus <input name="tage" type="number" min={1} max={60} defaultValue={m.tage_voraus} /></label>
        </div>
        <label>Webhook-Adresse (Zapier, Make, n8n, CRM) <input name="webhook" type="url" placeholder="https://…" defaultValue={m.webhook_url ?? ""} /></label>
        <label>Externer Kalender, ICS-Adresse (belegte Zeiten werden täglich übernommen) <input name="ics" type="url" placeholder="https://…/basic.ics" defaultValue={m.ics_import_url ?? ""} /></label>
        {m.ics_import_stand && <p className="leise">Zuletzt übernommen: {zeit(m.ics_import_stand)}</p>}
        <button className="knopf" type="submit" style={{ justifySelf: "start" }}>Speichern</button>
      </form>

      <h2>Schnittstellen</h2>
      <table>
        <tbody>
          <tr>
            <th>Kalender-Abo</th>
            <td>
              <code>{feed}</code>
              <p className="leise">In Google Kalender unter „Per URL hinzufügen“, in Outlook unter „Kalender abonnieren“, in Apple Kalender unter „Neues Kalenderabonnement“ eintragen.</p>
              <button className="knopf" onClick={async () => { await sb.rpc("neues_feed_token"); setMeldung("Neue Kalender-Adresse erzeugt, die alte gilt nicht mehr."); laden(); }}>Neue Adresse erzeugen</button>
            </td>
          </tr>
          <tr>
            <th>Webhook</th>
            <td>
              <p>Bei jeder neuen Anfrage, Bestätigung und Absage geht ein POST mit JSON an die Webhook-Adresse. Header <code>x-rundgang-signatur</code> = <code>sha256=</code> HMAC des Bodys mit diesem Geheimnis:</p>
              <code>{m.webhook_secret}</code>
            </td>
          </tr>
          <tr>
            <th>REST-API</th>
            <td>
              <p><code>GET /api/v1/termine?seit=…&amp;status=…</code> und <code>PATCH /api/v1/termine/&lt;id&gt;</code> mit <code>{"{"}&quot;status&quot;: &quot;bestaetigt&quot;{"}"}</code>, Header <code>Authorization: Bearer &lt;Schlüssel&gt;</code>.</p>
              {apiKey ? (
                <p>Neuer Schlüssel, wird nur jetzt angezeigt: <code>{apiKey}</code></p>
              ) : (
                <button className="knopf" onClick={async () => {
                  const { data, error } = await sb.rpc("neuer_api_schluessel");
                  if (error) setMeldung(`Fehler: ${error.message}`);
                  else setApiKey(data as string);
                }}>Schlüssel erzeugen</button>
              )}
            </td>
          </tr>
        </tbody>
      </table>
    </>
  );
}
