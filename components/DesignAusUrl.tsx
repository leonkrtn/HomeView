"use client";
import { useEffect } from "react";
import { DESIGNS, type Design } from "@/lib/objekt";

/** Übernimmt ?design= aus der Adresse für Seiten ohne eigenen Client-Zustand (Exposé). */
export default function DesignAusUrl() {
  useEffect(() => {
    const d = new URLSearchParams(location.search).get("design") as Design | null;
    const el = document.querySelector<HTMLElement>("[data-design]");
    if (d && DESIGNS.includes(d) && el) el.dataset.design = d;
  }, []);
  return null;
}
