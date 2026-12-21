# Gestaltung

Hier steht fest, was auf HomeView-Seiten nicht vorkommen darf, damit sie nicht nach Vorlage
aussehen.

- [verboten.md](verboten.md): die Liste. Vor jeder neuen Seite und jedem neuen Block lesen.
- `tests/gestaltung.test.ts` prüft den Teil, der sich automatisch prüfen lässt
  (runde Flächen, Verläufe, Emojis, Floskeln und Ähnliches). Läuft mit `npm test`.

Neue Regel: in `verboten.md` mit Begründung und „stattdessen“ eintragen, und wenn möglich im
Test prüfen. Ausnahmen genauso: erst hier festhalten, dann bauen.
