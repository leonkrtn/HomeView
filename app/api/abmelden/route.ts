import { cookies } from "next/headers";
import { COOKIE, vonHier, fremdeHerkunft } from "@/lib/zugang";

export async function POST(req: Request) {
  if (!vonHier(req)) return fremdeHerkunft();
  (await cookies()).set(COOKIE, "", { path: "/", maxAge: 0 });
  return Response.json({ weiter: "/de/anmelden" });
}
