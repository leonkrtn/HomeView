// Texte der HomeView-Startseite. Sie richtet sich an Makler: zeigen, was ein Rundgang ist,
// was er bringt, und zum Kontakt führen.
import type { Sprache } from "./objekt";

/** Kontakt für Makler. Vor dem Start durch die echte Adresse ersetzen. */
export const KONTAKT_EMAIL = process.env.NEXT_PUBLIC_KONTAKT_EMAIL || "kontakt@example.com";

const de = {
  titel: "HomeView: Wohnungen als Rundgang für Makler",
  beschreibung: "Aus einem kurzen Video wird ein Rundgang, durch den Interessenten Raum für Raum scrollen, mit Maßen, Fotos und Text zu jedem Raum.",
  nav: { beispiele: "Beispiele", ablauf: "Ablauf", kontakt: "Kontakt" },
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
  ablauf: {
    titel: "In drei Schritten zum Rundgang",
    schritte: [
      {
        titel: "Video drehen",
        text: "Einmal ruhig durch die Wohnung gehen und in jedem Raum zwei, drei Sekunden stehen bleiben. Ein aktuelles Handy reicht.",
      },
      {
        titel: "Rundgang bekommen",
        text: "Wir setzen die Haltepunkte, legen Flächen, Maße, Texte und Fotos für jeden Raum an und gestalten alles mit Ihrem Logo.",
      },
      {
        titel: "Link teilen",
        text: "Den Link setzen Sie ins Inserat, ins Exposé oder auf Ihre Website oder schicken ihn per WhatsApp. Am Ende führt der Rundgang zurück auf Ihre Seite.",
      },
    ],
  },
  inhalt: {
    titel: "Was in jedem Rundgang steckt",
    liste: [
      "Startseite mit Preis, Eckdaten und Beschreibung",
      "Jeder Raum mit Fläche und Maßen",
      "Fotos, Text und Ausstattung je Raum",
      "Bemaßter Plan zu jedem Raum",
      "Deutsch und Englisch",
      "Ihr Logo, Ihre Farbe, Ihr Link am Ende",
    ],
  },
  kontakt: {
    titel: "Ihr nächstes Objekt als Rundgang",
    text: "Schreiben Sie uns, welches Objekt Sie zeigen möchten. Wir melden uns und besprechen mit Ihnen, wie das Video entsteht.",
    knopf: "E-Mail schreiben",
    betreff: "Rundgang für ein Objekt",
  },
  fuss: "Die Beispielobjekte haben erfundene Angaben. Videos und Fotos: Pexels, freie Lizenz.",
};

type Text = typeof de;

const en: Text = {
  titel: "HomeView: walk-through tours of homes for estate agents",
  beschreibung: "A short video becomes a tour that buyers and tenants scroll through room by room, with dimensions, photos and text for every room.",
  nav: { beispiele: "Examples", ablauf: "How it works", kontakt: "Contact" },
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
  ablauf: {
    titel: "Three steps to a tour",
    schritte: [
      {
        titel: "Film a video",
        text: "Walk calmly through the home and pause for two or three seconds in every room. A recent phone is enough.",
      },
      {
        titel: "Get the tour",
        text: "We set the stops, add area, dimensions, text and photos for every room and style it all with your logo.",
      },
      {
        titel: "Share the link",
        text: "Put the link in the listing, the brochure or on your website, or send it via WhatsApp. At the end the tour leads back to your page.",
      },
    ],
  },
  inhalt: {
    titel: "What every tour includes",
    liste: [
      "Opening page with price, key facts and description",
      "Every room with area and dimensions",
      "Photos, text and features for each room",
      "Dimensioned plan of every room",
      "German and English",
      "Your logo, your colour, your link at the end",
    ],
  },
  kontakt: {
    titel: "Your next listing as a tour",
    text: "Tell us which property you would like to show. We will get back to you and talk through how the video is made.",
    knopf: "Send an email",
    betreff: "A tour for a property",
  },
  fuss: "The sample properties have invented details. Videos and photos: Pexels, free licence.",
};

export const startText = (s: Sprache): Text => (s === "en" ? en : de);
