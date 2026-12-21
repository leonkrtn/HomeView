const GUELTIG = /^[a-z0-9][a-z0-9._-]*(\/[a-z0-9][a-z0-9._-]*)*$/;

/** Schützt vor Pfaden von außen ("..", Großbuchstaben, Sonderzeichen). */
export function pruefeSchluessel(schluessel: string) {
  if (!GUELTIG.test(schluessel) || schluessel.split("/").some((t) => t.includes("..")))
    throw new Error(`ungültiger Schlüssel: ${schluessel}`);
  return schluessel;
}
