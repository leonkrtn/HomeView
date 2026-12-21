"use client";
export default function DruckKnopf({ text }: { text: string }) {
  return (
    <button type="button" className="haupt nicht-drucken" onClick={() => window.print()}>
      {text}
    </button>
  );
}
