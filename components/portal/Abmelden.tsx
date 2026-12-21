"use client";
import { sende } from "./api";

export default function Abmelden() {
  return (
    <button
      type="button"
      className="p-textknopf"
      onClick={async () => {
        await sende("/api/abmelden", "POST").catch(() => {});
        window.location.href = "/de/anmelden";
      }}
    >
      Abmelden
    </button>
  );
}
