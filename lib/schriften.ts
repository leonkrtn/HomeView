// Eine freie Schrift für alles: Schibsted Grotesk (SIL Open Font License), als variable Schrift.
import { Schibsted_Grotesk } from "next/font/google";

const schibsted = Schibsted_Grotesk({ subsets: ["latin"], variable: "--f-schibsted", display: "swap" });

export const schriftKlassen = schibsted.variable;
