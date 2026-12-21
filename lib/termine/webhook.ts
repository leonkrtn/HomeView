import { createHmac } from "node:crypto";
import type { MaklerZeile, TerminZeile } from "./supabase";

export type Ereignis = "termin.angefragt" | "termin.bestaetigt" | "termin.abgesagt";

/**
 * Meldet eine Änderung an die Webhook-Adresse des Maklers (Zapier, Make, n8n, CRM).
 * Signatur: Header X-Rundgang-Signatur = "sha256=" + HMAC-SHA256(Body, webhook_secret).
 */
export async function sendeWebhook(m: Pick<MaklerZeile, "webhook_url" | "webhook_secret">, ereignis: Ereignis, termin: TerminZeile) {
  if (!m.webhook_url) return;
  const body = JSON.stringify({ ereignis, zeit: new Date().toISOString(), termin });
  const signatur = createHmac("sha256", m.webhook_secret).update(body).digest("hex");
  try {
    await fetch(m.webhook_url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-rundgang-ereignis": ereignis, "x-rundgang-signatur": `sha256=${signatur}` },
      body,
      signal: AbortSignal.timeout(4000),
    });
  } catch (e) {
    console.warn("Webhook fehlgeschlagen", m.webhook_url, e);
  }
}
