// Freie Schriften der vier Designs. preload: false, damit der Browser nur die Schriften lädt,
// die das gewählte Design tatsächlich verwendet.
import { Bricolage_Grotesque, Geist, Geist_Mono, Bodoni_Moda, Libre_Franklin, IBM_Plex_Sans_Condensed, IBM_Plex_Mono, Alegreya, Alegreya_Sans, Spectral, Archivo } from "next/font/google";

// HomeView: Schriftzug und Überschriften in Bricolage Grotesque, Text in Geist
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--f-bricolage", axes: ["opsz", "wdth"], preload: false, display: "swap" });
const geist = Geist({ subsets: ["latin"], variable: "--f-geist", preload: false, display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--f-geistmono", preload: false, display: "swap" });
const bodoni = Bodoni_Moda({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--f-bodoni", preload: false, display: "swap" });
const franklin = Libre_Franklin({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--f-franklin", preload: false, display: "swap" });
const plexCond = IBM_Plex_Sans_Condensed({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--f-plexcond", preload: false, display: "swap" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--f-plexmono", preload: false, display: "swap" });
const alegreya = Alegreya({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--f-alegreya", preload: false, display: "swap" });
const alegreyaSans = Alegreya_Sans({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--f-alegreyasans", preload: false, display: "swap" });
const spectral = Spectral({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--f-spectral", preload: false, display: "swap" });
const archivo = Archivo({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--f-archivo", preload: false, display: "swap" });

export const schriftKlassen = [bricolage, geist, geistMono, bodoni, franklin, plexCond, plexMono, alegreya, alegreyaSans, spectral, archivo]
  .map((f) => f.variable)
  .join(" ");
