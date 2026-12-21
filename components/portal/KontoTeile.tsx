"use client";
// Kleine Bedienteile im Makler-Konto: neues Projekt, Passwort ändern.
import { useState } from "react";
import { sende } from "./api";

export function NeuesProjekt({ klein = false }: { klein?: boolean }) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState("");
  return (
    <div className="p-zeile">
      <button
        type="button"
        className={klein ? "p-knopf klein" : "p-knopf"}
        disabled={laeuft}
        onClick={async () => {
          setLaeuft(true);
          try {
            const r = await sende<{ id: string }>("/api/konto/einreichungen", "POST");
            window.location.href = `/de/konto/${r.id}`;
          } catch (e) {
            setFehler((e as Error).message);
            setLaeuft(false);
          }
        }}
      >
        Neues Projekt anlegen
      </button>
      {fehler && <p className="p-fehler" role="alert">{fehler}</p>}
    </div>
  );
}

export function PasswortAendern() {
  const [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      className="p-formular p-schmal"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        if (f.get("neu") !== f.get("neu2")) return setMeldung({ ok: false, text: "Die beiden neuen Passwörter sind nicht gleich" });
        try {
          await sende("/api/konto/passwort", "POST", { alt: f.get("alt"), neu: f.get("neu") });
          form.reset();
          setMeldung({ ok: true, text: "Passwort geändert. Andere Geräte sind jetzt abgemeldet." });
        } catch (err) {
          setMeldung({ ok: false, text: (err as Error).message });
        }
      }}
    >
      <label className="p-feld"><span>Bisheriges Passwort</span><input name="alt" type="password" autoComplete="current-password" required /></label>
      <label className="p-feld"><span>Neues Passwort, mindestens 10 Zeichen</span><input name="neu" type="password" autoComplete="new-password" minLength={10} required /></label>
      <label className="p-feld"><span>Neues Passwort wiederholen</span><input name="neu2" type="password" autoComplete="new-password" minLength={10} required /></label>
      {meldung && <p className={meldung.ok ? "p-ok" : "p-fehler"} role="status">{meldung.text}</p>}
      <div className="p-zeile"><button className="p-knopf zweit">Passwort ändern</button></div>
    </form>
  );
}
