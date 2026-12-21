// Schlanker Client für die onOffice-enterprise-API (https://api.onoffice.de/api/stable/api.php).
// Aufbau und Signatur wie im offiziellen PHP-SDK von onOffice (github.com/onOfficeGmbH/sdk):
// Jede Aktion wird mit HMAC-SHA256 über Zeitstempel, Token, Ressourcentyp und Aktions-ID signiert.
// Nur auf dem Server verwenden: das Secret darf nie in den Browser.
import { createHmac } from "node:crypto";

export const AKTION = {
  lesen: "urn:onoffice-de-ns:smart:2.5:smartml:action:read",
  anlegen: "urn:onoffice-de-ns:smart:2.5:smartml:action:create",
  aendern: "urn:onoffice-de-ns:smart:2.5:smartml:action:modify",
  holen: "urn:onoffice-de-ns:smart:2.5:smartml:action:get",
  ausfuehren: "urn:onoffice-de-ns:smart:2.5:smartml:action:do",
  loeschen: "urn:onoffice-de-ns:smart:2.5:smartml:action:delete",
} as const;

export const STANDARD_SERVER = "https://api.onoffice.de/api/stable/api.php";

/** API-Benutzer aus onOffice (Extras → Einstellungen → API-Benutzer): Token und Secret. */
export interface Zugang {
  token: string;
  secret: string;
  /** Andere API-Adresse, z. B. für Tests. */
  server?: string;
}

export interface Aktion {
  aktion: keyof typeof AKTION;
  /** Ressourcentyp, z. B. "address", "estate", "agentslog". */
  typ: string;
  /** Datensatz-ID für ändern oder löschen. */
  id?: string | number;
  /** Kennung bei "holen" (z. B. "search"). */
  kennung?: string;
  parameter?: Record<string, unknown>;
}

export interface Datensatz {
  id: string;
  type?: string;
  elements: Record<string, unknown>;
}

export interface Ergebnis {
  ok: boolean;
  fehlercode: number;
  meldung: string;
  datensaetze: Datensatz[];
}

export class OnOfficeFehler extends Error {
  code?: number;
  constructor(meldung: string, code?: number) {
    super(meldung);
    this.name = "OnOfficeFehler";
    this.code = code;
  }
}

/** Signatur Version 2: base64(HMAC-SHA256(zeitstempel + token + ressourcentyp + aktionsId, secret)). */
export function signatur(z: Pick<Zugang, "token" | "secret">, zeitstempel: number, typ: string, aktionId: string) {
  return createHmac("sha256", z.secret).update(`${zeitstempel}${z.token}${typ}${aktionId}`).digest("base64");
}

/** Baut den Anfragekörper; getrennt, damit er sich ohne Netz prüfen lässt. */
export function anfrageKoerper(z: Zugang, aktionen: Aktion[], jetzt = Date.now()) {
  const zeitstempel = Math.floor(jetzt / 1000);
  return {
    token: z.token,
    request: {
      actions: aktionen.map((a) => {
        const aktionId = AKTION[a.aktion];
        return {
          actionid: aktionId,
          identifier: a.kennung ?? "",
          parameters: a.parameter ?? {},
          resourceid: a.id === undefined ? "" : String(a.id),
          resourcetype: a.typ,
          timestamp: zeitstempel,
          hmac: signatur(z, zeitstempel, a.typ, aktionId),
          hmac_version: 2,
        };
      }),
    },
  };
}

interface Antwort {
  status?: { code?: number; errorcode?: number; message?: string };
  response?: {
    results?: {
      status?: { errorcode?: number; message?: string };
      data?: { records?: Datensatz[] };
    }[];
  };
}

/** Schickt mehrere Aktionen in einer Anfrage. Liefert je Aktion ein Ergebnis in derselben Reihenfolge. */
export async function onoffice(z: Zugang, aktionen: Aktion[]): Promise<Ergebnis[]> {
  const server = z.server ?? STANDARD_SERVER;
  const antwort = await fetch(server, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(anfrageKoerper(z, aktionen)),
    signal: AbortSignal.timeout(10_000),
  }).catch((e: unknown) => {
    const grund = e instanceof Error ? ((e.cause as Error | undefined)?.message ?? e.message) : String(e);
    throw new OnOfficeFehler(`${new URL(server).host} nicht erreichbar: ${grund}`);
  });
  if (!antwort.ok) throw new OnOfficeFehler(`onOffice antwortet mit HTTP ${antwort.status}`, antwort.status);
  const daten = (await antwort.json()) as Antwort;
  const ergebnisse = daten.response?.results;
  if (!Array.isArray(ergebnisse)) {
    // z. B. falscher Token: dann gibt es nur den Status der ganzen Anfrage
    throw new OnOfficeFehler(daten.status?.message || "onOffice hat keine Ergebnisse geliefert", daten.status?.errorcode ?? daten.status?.code);
  }
  return ergebnisse.map((e) => {
    const fehlercode = Number(e.status?.errorcode ?? 500);
    return { ok: fehlercode === 0, fehlercode, meldung: e.status?.message ?? "", datensaetze: e.data?.records ?? [] };
  });
}

/** Eine Aktion; wirft bei einem Fehler von onOffice. */
export async function onofficeEins(z: Zugang, aktion: Aktion): Promise<Datensatz[]> {
  const [e] = await onoffice(z, [aktion]);
  if (!e?.ok) throw new OnOfficeFehler(`${aktion.typ}: ${e?.meldung || "Fehler"} (Code ${e?.fehlercode})`, e?.fehlercode);
  return e.datensaetze;
}
