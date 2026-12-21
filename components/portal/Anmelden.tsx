"use client";
import { useState } from "react";
import { sende } from "./api";

export default function Anmelden() {
  const [fehler, setFehler] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  return (
    <form
      className="p-formular p-schmal"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setLaeuft(true);
        setFehler("");
        try {
          const x = await sende<{ weiter: string }>("/api/anmelden", "POST", { email: f.get("email"), passwort: f.get("passwort") });
          window.location.href = x.weiter;
        } catch (err) {
          setFehler((err as Error).message);
          setLaeuft(false);
        }
      }}
    >
      <label className="p-feld">
        <span>E-Mail</span>
        <input name="email" type="email" autoComplete="username" required />
      </label>
      <label className="p-feld">
        <span>Passwort</span>
        <input name="passwort" type="password" autoComplete="current-password" required />
      </label>
      {fehler && <p className="p-fehler" role="alert">{fehler}</p>}
      <div className="p-zeile">
        <button className="p-knopf" disabled={laeuft}>{laeuft ? "Wird geprüft …" : "Anmelden"}</button>
      </div>
    </form>
  );
}
