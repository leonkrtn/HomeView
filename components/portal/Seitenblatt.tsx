"use client";
// Blatt, das von rechts hereinkommt: Details zu einer Zeile, ohne die Liste zu verlassen.
import { useEffect, useRef, type ReactNode } from "react";

export default function Seitenblatt({ offen, titel, unter, onZu, children, fuss }: {
  offen: boolean;
  titel: ReactNode;
  unter?: ReactNode;
  onZu: () => void;
  children: ReactNode;
  fuss?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!offen) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onZu();
    window.addEventListener("keydown", k);
    document.documentElement.classList.add("gesperrt");
    ref.current?.focus();
    return () => {
      window.removeEventListener("keydown", k);
      document.documentElement.classList.remove("gesperrt");
    };
  }, [offen, onZu]);
  if (!offen) return null;
  return (
    <div className="p-blatt-grund" onClick={(e) => e.target === e.currentTarget && onZu()}>
      <div className="p-seitenblatt" role="dialog" aria-modal="true" tabIndex={-1} ref={ref}>
        <header className="p-seitenblatt-kopf">
          <div>
            <h2>{titel}</h2>
            {unter && <div className="p-leise">{unter}</div>}
          </div>
          <button type="button" className="p-textknopf" onClick={onZu}>Schließen</button>
        </header>
        <div className="p-seitenblatt-inhalt">{children}</div>
        {fuss && <footer className="p-seitenblatt-fuss">{fuss}</footer>}
      </div>
    </div>
  );
}
