"use client";
// Bausteine für Listen in Verwaltung und Konto: Reiter, Suche, Auswahl in der Adresse.
import { useCallback, useEffect, useState } from "react";

/** Wert, der zusätzlich in der Adresse steht (?id=…), damit Links direkt dorthin führen. */
export function useAdresse(name: string, start: string | null = null) {
  const [wert, setWert] = useState<string | null>(start);
  useEffect(() => {
    const x = new URL(window.location.href).searchParams.get(name);
    if (x !== null) setWert(x);
  }, [name]);
  const setze = useCallback((neu: string | null) => {
    setWert(neu);
    const u = new URL(window.location.href);
    if (neu === null || neu === "") u.searchParams.delete(name);
    else u.searchParams.set(name, neu);
    window.history.replaceState(null, "", u);
  }, [name]);
  return [wert, setze] as const;
}

export function Reiter<T extends string>({ punkte, wert, setze }: {
  punkte: { wert: T; text: string; zahl?: number }[];
  wert: T;
  setze: (w: T) => void;
}) {
  return (
    <div className="app-reiter" role="tablist">
      {punkte.map((p) => (
        <button key={p.wert} type="button" role="tab" aria-selected={p.wert === wert} onClick={() => setze(p.wert)}>
          {p.text}{p.zahl !== undefined && <span className="app-zahl">{p.zahl}</span>}
        </button>
      ))}
    </div>
  );
}

export function Suche({ wert, setze, platzhalter }: { wert: string; setze: (s: string) => void; platzhalter: string }) {
  return (
    <label className="p-suche">
      <span className="p-versteckt">Suchen</span>
      <input type="search" value={wert} placeholder={platzhalter} onChange={(e) => setze(e.target.value)} />
    </label>
  );
}

/** Enthält jedes Wort der Suche irgendwo in den Feldern? */
export function passt(suche: string, ...felder: (string | undefined)[]) {
  const text = felder.filter(Boolean).join(" ").toLocaleLowerCase("de");
  return suche.toLocaleLowerCase("de").split(/\s+/).filter(Boolean).every((w) => text.includes(w));
}

/** Ausführen und Fehler als Text festhalten. */
export function useAktion() {
  const [fehler, setFehler] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const fuehreAus = useCallback(async (fn: () => Promise<unknown>) => {
    setFehler("");
    setLaeuft(true);
    try { await fn(); } catch (e) { setFehler((e as Error).message); } finally { setLaeuft(false); }
  }, []);
  return { fehler, setFehler, laeuft, fuehreAus };
}
