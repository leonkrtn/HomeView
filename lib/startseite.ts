// Texte der HomeView-Startseite. Sie richtet sich an Makler: zeigen, was ein Rundgang ist,
// was er bringt, und zum Kontakt führen.
import type { Sprache } from "./objekt";

/** Kontakt für Makler. Vor dem Start durch die echte Adresse ersetzen. */
export const KONTAKT_EMAIL = process.env.NEXT_PUBLIC_KONTAKT_EMAIL || "kontakt@example.com";

const de = {
  titel: "HomeView: Wohnungen als Rundgang für Makler",
  beschreibung: "Aus einem kurzen Video wird ein Rundgang, durch den Interessenten Raum für Raum scrollen, mit Maßen, Fotos und Text zu jedem Raum.",
  nav: { beispiele: "Beispiele", kontakt: "Rundgang anfragen", anmelden: "Anmelden" },
  held: {
    titel: "Ein Rundgang statt einer Fotogalerie.",
    text: "HomeView macht aus einem kurzen Video einen Rundgang, durch den Interessenten Raum für Raum scrollen: mit Fläche, Maßen, Fotos und einem Satz zu jedem Raum. Sie verschicken nur einen Link.",
    beispiel: "Beispiel ansehen",
    kontakt: "Kontakt aufnehmen",
  },
  beispiele: {
    titel: "So sieht es für Ihre Interessenten aus",
    text: "Vier Beispielobjekte mit erfundenen Angaben. Am besten auf dem Handy öffnen, dort wird ein Rundgang meistens angesehen.",
    ansehen: "Rundgang ansehen",
    raeume: (n: number) => `${n} Räume`,
  },
  vorteile: {
    titel: "Was ein Rundgang Ihnen bringt",
    liste: [
      {
        titel: "Anfragen von Leuten, die die Wohnung kennen",
        text: "Interessenten sehen jeden Raum mit Maßen, bevor sie sich melden. Wer danach anfragt, weiß, dass Schnitt und Größe passen. Besichtigungen, die nach zwei Minuten vorbei sind, werden seltener.",
      },
      {
        titel: "Ihr Objekt bleibt hängen",
        text: "Neben Fotogalerien auf den Portalen ist ein Rundgang das Objekt, an das man sich erinnert und das man weiterschickt. Ihr Logo und Ihre Farbe stehen auf jeder Seite.",
      },
      {
        titel: "Kein Aufwand auf Ihrer Seite",
        text: "Sie drehen ein ruhiges Video und schicken uns die Angaben aus dem Exposé. Den Rundgang bauen wir. Er läuft als Link auf jedem Handy und Rechner, ohne App.",
      },
    ],
    crm: "Sie arbeiten mit onOffice? Anfragen aus dem Rundgang lassen sich später direkt dort übernehmen.",
  },
  kontakt: {
    titel: "Ihr nächstes Objekt als Rundgang",
    text: "Sagen Sie uns, welches Objekt Sie zeigen möchten. Wir melden uns und besprechen mit Ihnen, wie das Video entsteht. Danach bekommen Sie ein Konto, laden dort Video und Fotos hoch und sehen später Link und Aufrufe Ihrer Rundgänge.",
    knopf: "Rundgang anfragen",
    mail: "Lieber per E-Mail:",
    betreff: "Rundgang für ein Objekt",
  },
  fuss: "Die Beispielobjekte haben erfundene Angaben. Videos und Fotos: Pexels, freie Lizenz.",
};

type Text = typeof de;

const en: Text = {
  titel: "HomeView: walk-through tours of homes for estate agents",
  beschreibung: "A short video becomes a tour that buyers and tenants scroll through room by room, with dimensions, photos and text for every room.",
  nav: { beispiele: "Examples", kontakt: "Request a tour", anmelden: "Log in" },
  held: {
    titel: "A walk-through instead of a photo gallery.",
    text: "HomeView turns a short video into a tour that people scroll through room by room: with area, dimensions, photos and a sentence for every room. All you send is a link.",
    beispiel: "See an example",
    kontakt: "Get in touch",
  },
  beispiele: {
    titel: "What your prospects see",
    text: "Four sample properties with invented details. Best opened on a phone, which is where most tours are watched.",
    ansehen: "View tour",
    raeume: (n: number) => `${n} rooms`,
  },
  vorteile: {
    titel: "What a tour does for you",
    liste: [
      {
        titel: "Enquiries from people who know the home",
        text: "Prospects see every room with its dimensions before they get in touch. Whoever enquires afterwards knows the layout and size fit. Viewings that are over after two minutes become rarer.",
      },
      {
        titel: "Your listing is remembered",
        text: "Next to photo galleries on the portals, a tour is the listing people remember and pass on. Your logo and your colour are on every page.",
      },
      {
        titel: "No work on your side",
        text: "You film a calm video and send us the details from the brochure. We build the tour. It runs as a link on any phone or computer, without an app.",
      },
    ],
    crm: "Working with onOffice? Enquiries from the tour can later go straight into it.",
  },
  kontakt: {
    titel: "Your next listing as a tour",
    text: "Tell us which property you would like to show. We will get back to you and talk through how the video is made. You then get an account, upload the video and photos there, and later see the link and views of your tours.",
    knopf: "Request a tour",
    mail: "Prefer email:",
    betreff: "A tour for a property",
  },
  fuss: "The sample properties have invented details. Videos and photos: Pexels, free licence.",
};

export const startText = (s: Sprache): Text => (s === "en" ? en : de);
