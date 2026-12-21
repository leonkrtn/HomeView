import { termineAn, ausgeschaltet } from "@/lib/funktionen";
import { storniere } from "@/lib/termine/dienst";
import { supabaseAktiv } from "@/lib/termine/supabase";

export const dynamic = "force-dynamic";

/** Besucher sagt den eigenen Termin ab: POST { token } (Token aus der Buchungsantwort). */
export async function POST(req: Request) {
  if (!termineAn) return ausgeschaltet();
  const { token } = (await req.json().catch(() => ({}))) as { token?: string };
  if (!supabaseAktiv()) return Response.json({ ok: true, demo: true });
  if (!token || !/^[a-f0-9]{36}$/.test(token)) return Response.json({ ok: false }, { status: 400 });
  const ok = await storniere(token);
  return Response.json({ ok }, { status: ok ? 200 : 404 });
}
