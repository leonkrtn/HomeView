// Kleine Lagekarte aus OpenStreetMap-Kacheln, ohne Kartenbibliothek.
// Zeigt nur einen Kreis um die ungefähre Lage, nie die genaue Adresse.
const KACHEL = 256;

function zuKachel(lat: number, lng: number, z: number) {
  const n = 2 ** z;
  const x = ((lng + 180) / 360) * n;
  const r = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n;
  return { x, y };
}

export default function Karte({ lat, lng, radius, zoom = 15, label }: { lat: number; lng: number; radius: number; zoom?: number; label: string }) {
  const { x, y } = zuKachel(lat, lng, zoom);
  const breite = 3, hoehe = 2;
  const x0 = Math.floor(x - breite / 2), y0 = Math.floor(y - hoehe / 2);
  const kacheln: { kx: number; ky: number }[] = [];
  for (let ky = y0; ky <= y0 + hoehe; ky++) for (let kx = x0; kx <= x0 + breite; kx++) kacheln.push({ kx, ky });
  // Meter pro Pixel bei dieser Zoomstufe
  const mpp = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;
  const rPx = radius / mpp;
  const px = (x - x0) * KACHEL, py = (y - y0) * KACHEL;
  const w = (breite + 1) * KACHEL, h = (hoehe + 1) * KACHEL;
  // Ausschnitt so legen, dass der Kreis mittig sitzt
  const vb = `${px - 380} ${py - 230} 760 460`;
  return (
    <figure className="karte">
      <svg viewBox={vb} role="img" aria-label={label} preserveAspectRatio="xMidYMid slice">
        <g className="karte-kacheln">
          {kacheln.map(({ kx, ky }) => (
            <image
              key={`${kx}-${ky}`}
              href={`https://tile.openstreetmap.org/${zoom}/${kx}/${ky}.png`}
              x={(kx - x0) * KACHEL}
              y={(ky - y0) * KACHEL}
              width={KACHEL}
              height={KACHEL}
            />
          ))}
        </g>
        <circle className="karte-kreis" cx={px} cy={py} r={rPx} />
        <rect x={0} y={0} width={w} height={h} fill="none" />
      </svg>
      <figcaption>
        © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>
      </figcaption>
    </figure>
  );
}
