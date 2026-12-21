// Die drei freien Schriften von HomeView und den vier Designs, alle als variable Schriften.
// preload: false, damit der Browser nur die Schriften lädt, die die Seite tatsächlich verwendet.
import { Schibsted_Grotesk, Chivo, Familjen_Grotesk } from "next/font/google";

// HomeView (Wortmarke, Startseite, Verwaltung), Magazin und Mix
const schibsted = Schibsted_Grotesk({ subsets: ["latin"], variable: "--f-schibsted", preload: false, display: "swap" });
// Bauplan, dazu die Zahlen im Mix
const chivo = Chivo({ subsets: ["latin"], variable: "--f-chivo", preload: false, display: "swap" });
// Wohnlich
const familjen = Familjen_Grotesk({ subsets: ["latin"], variable: "--f-familjen", preload: false, display: "swap" });

export const schriftKlassen = [schibsted, chivo, familjen].map((f) => f.variable).join(" ");
