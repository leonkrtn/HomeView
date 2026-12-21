import type { Metadata } from "next";
import type { Sprache } from "@/lib/objekt";
import Kopf from "@/components/portal/Kopf";
import AnfrageFormular from "@/components/portal/AnfrageFormular";

type P = { params: Promise<{ lang: string }> };

const TEXT = {
  de: {
    titel: "Rundgang anfragen",
    text: "Erzählen Sie uns kurz, um welches Objekt es geht. Dateien brauchen wir noch nicht: Passt es, bekommen Sie ein Konto und laden Video und Fotos dort hoch.",
    konto: "Sie haben schon ein Konto?",
    anmelden: "Anmelden",
    zurueck: "Zur Startseite",
  },
  en: {
    titel: "Request a tour",
    text: "Tell us briefly which property it is about. We do not need any files yet: if it is a fit, you get an account and upload the video and photos there.",
    konto: "Already have an account?",
    anmelden: "Log in",
    zurueck: "Home page",
  },
};

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang } = await params;
  return { title: TEXT[lang as Sprache].titel };
}

export default async function Seite({ params }: P) {
  const { lang } = await params;
  const s = lang as Sprache;
  const w = TEXT[s];
  return (
    <main className="portal">
      <Kopf s={s} links={[{ href: `/${s}`, text: w.zurueck }, { href: "/de/anmelden", text: w.anmelden }]} />
      <div className="p-inhalt p-schmal-seite">
        <h1>{w.titel}</h1>
        <p className="p-einleitung">{w.text}</p>
        <AnfrageFormular s={s} />
        <p className="p-leise p-fussnote">{w.konto} <a href="/de/anmelden">{w.anmelden}</a></p>
      </div>
    </main>
  );
}
