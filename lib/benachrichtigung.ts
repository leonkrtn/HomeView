// Benachrichtigung an HomeView bei neuen Anfragen und Einreichungen. Nur auf dem Server.
//
// Vorbereitet, aber noch aus: Solange kein Mail-Dienst eingerichtet ist, steht die Nachricht nur
// im Server-Log. Zum Einschalten hier einen Dienst anbinden (z. B. Resend, Postmark oder SMTP)
// und den Schlüssel als Umgebungsvariable setzen. Empfänger: HOMEVIEW_MAIL_AN.
export async function benachrichtige(betreff: string, text: string) {
  const an = process.env.HOMEVIEW_MAIL_AN;
  if (!an || !process.env.HOMEVIEW_MAIL_DIENST) {
    console.info(`[benachrichtigung] ${betreff}`);
    return { gesendet: false };
  }
  // Hier den Mail-Dienst aufrufen, z. B.:
  // await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: "HomeView <…>", to: an, subject: betreff, text }) });
  void text;
  console.info(`[benachrichtigung] (kein Dienst angebunden) ${betreff}`);
  return { gesendet: false };
}
