// HomeView als reine Wortmarke, ohne Bildzeichen.
export default function Logo({ className }: { className?: string }) {
  return <span className={`wortmarke ${className ?? ""}`}>HomeView</span>;
}
