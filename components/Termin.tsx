"use client";
import { useEffect, useState } from "react";
import type { Sprache } from "@/lib/objekt";
import { woerter } from "@/lib/i18n";

interface Tag { datum: string; slots: string[] }
interface Antwort { zeitzone: string; dauer: number; demo: boolean; tage: Tag[] }

export default function Termin({ objektId, sprache }: { objektId: string; sprache: Sprache }) {
  const w = woerter(sprache);
  const [daten, setDaten] = useState<Antwort | null>(null);
  const [fehlerLaden, setFehlerLaden] = useState(false);
  const [tag, setTag] = useState(0);
  const [slot, setSlot] = useState<string | null>(null);
  const [status, setStatus] = useState<"frei" | "sendet" | "ok" | "fehler">("frei");
  const [demo, setDemo] = useState(false);
  const [absagen, setAbsagen] = useState<string | null>(null);
  const [abgesagt, setAbgesagt] = useState(false);

  useEffect(() => {
    let weg = false;
    fetch(`/api/termine/slots?objekt=${encodeURIComponent(objektId)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: Antwort) => {
        if (weg) return;
        setDaten(d);
        setTag(Math.max(0, d.tage.findIndex((x) => x.slots.length > 0)));
      })
      .catch(() => !weg && setFehlerLaden(true));
    return () => {
      weg = true;
    };
  }, [objektId]);

  async function senden(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!slot) return;
    const f = new FormData(e.currentTarget);
    setStatus("sendet");
    try {
      const r = await fetch("/api/termine", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          objekt: objektId,
          start: slot,
          name: f.get("name"),
          email: f.get("email"),
          telefon: f.get("telefon") || undefined,
          nachricht: f.get("nachricht") || undefined,
          sprache,
          website: f.get("website") || undefined,
        }),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error(j.fehler || "fehler");
      setDemo(!!j.demo);
      setAbsagen(j.absagen ?? null);
      setStatus("ok");
    } catch {
      setStatus("fehler");
    }
  }

  if (status === "ok") {
    const d = new Date(slot!);
    return (
      <div className="termin-ok" role="status">
        <p className="termin-zeit">
          {w.tag(d)}, {w.uhr(d, daten?.zeitzone ?? "Europe/Berlin")}
        </p>
        <p>{abgesagt ? w.abgesagt : demo ? w.gebuchtDemo : w.gebucht}</p>
        {absagen && !abgesagt && (
          <button
            type="button"
            className="schliessen"
            onClick={async () => {
              const r = await fetch("/api/termine/absagen", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: absagen }) });
              if (r.ok) setAbgesagt(true);
            }}
          >
            {w.absagen}
          </button>
        )}
      </div>
    );
  }

  if (fehlerLaden) return <p className="leise">{w.keineTermine}</p>;
  if (!daten) return <p className="leise">{w.terminLaedt}</p>;
  if (!daten.tage.some((x) => x.slots.length)) return <p className="leise">{w.keineTermine}</p>;

  const aktuell = daten.tage[tag];
  return (
    <form className="termin" onSubmit={senden}>
      <div className="termin-tage" role="tablist">
        {daten.tage.map((x, i) => {
          const d = new Date(x.datum + "T12:00:00");
          return (
            <button
              type="button"
              role="tab"
              key={x.datum}
              aria-selected={i === tag}
              disabled={!x.slots.length}
              onClick={() => {
                setTag(i);
                setSlot(null);
              }}
            >
              {w.tag(d)}
            </button>
          );
        })}
      </div>
      <div className="termin-zeiten">
        {aktuell.slots.map((s) => (
          <button type="button" key={s} aria-pressed={slot === s} onClick={() => setSlot(s)}>
            {w.uhr(new Date(s), daten.zeitzone)}
          </button>
        ))}
      </div>
      {slot && (
        <div className="termin-felder">
          <label>
            <span>{w.name}</span>
            <input name="name" required autoComplete="name" maxLength={120} />
          </label>
          <label>
            <span>{w.email}</span>
            <input name="email" type="email" required autoComplete="email" maxLength={200} />
          </label>
          <label>
            <span>
              {w.telefon} <em>{w.optional}</em>
            </span>
            <input name="telefon" type="tel" autoComplete="tel" maxLength={40} />
          </label>
          <label className="breit">
            <span>
              {w.nachricht} <em>{w.optional}</em>
            </span>
            <textarea name="nachricht" rows={3} maxLength={2000} />
          </label>
          {/* Falle für Spam-Bots, für Menschen unsichtbar */}
          <input name="website" tabIndex={-1} autoComplete="off" className="falle" aria-hidden="true" />
          <p className="leise breit">{w.datenschutz}</p>
          <button className="haupt" type="submit" disabled={status === "sendet"}>
            {w.buchen}
          </button>
          {status === "fehler" && <p className="fehler breit">{w.fehlerBuchen}</p>}
          {daten.demo && <p className="leise breit">{w.gebuchtDemo}</p>}
        </div>
      )}
    </form>
  );
}
