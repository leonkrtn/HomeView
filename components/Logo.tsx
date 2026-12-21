// HomeView-Logo: Bildmarke als SVG, Schriftzug als Text in Geist (fett „Home“, normal „View“).
const PFADE = [
  "M13.4 246 L13.4 127.5 A34 34 0 0 1 23.9 102.9 L104.1 26.8 A46 46 0 0 1 167.4 26.8 L247.6 102.9 A34 34 0 0 1 258.2 127.5 L258.2 246",
  "M53.3 222.4 L53.3 142.2 A27.2 27.2 0 0 1 61.7 122.5 L110.4 76.2 A36.8 36.8 0 0 1 161.1 76.2 L209.8 122.5 A27.2 27.2 0 0 1 218.3 142.2 L218.3 222.4",
  "M94.3 198.6 L94.3 155.7 A20.4 20.4 0 0 1 100.6 140.9 L116.7 125.6 A27.6 27.6 0 0 1 154.8 125.6 L170.9 140.9 A20.4 20.4 0 0 1 177.3 155.7 L177.3 198.6"
];

export function Bildmarke({ className, titel }: { className?: string; titel?: string }) {
  return (
    <svg className={className} viewBox="0 0 272 260" fill="none" stroke="currentColor" strokeWidth={25.8} strokeLinecap="round" strokeLinejoin="round" role={titel ? "img" : undefined} aria-hidden={titel ? undefined : true} aria-label={titel}>
      {PFADE.map((d) => <path key={d} d={d} />)}
    </svg>
  );
}

export default function Logo({ className }: { className?: string }) {
  return (
    <span className={`logo ${className ?? ""}`}>
      <Bildmarke className="logo-marke" />
      <span className="logo-schrift">
        <b>Home</b>View
      </span>
    </span>
  );
}
