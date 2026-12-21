// ZIP-Datei als Strom, ohne Kompression (Video und Fotos sind schon komprimiert) und ohne alles
// in den Speicher zu laden. Größe und CRC jeder Datei sind vorher bekannt (beim Upload
// mitgerechnet), deshalb steht die Länge des ZIPs vorab fest. Ab 4 GB greift ZIP64.
import { crc32 } from "node:zlib";

export interface ZipEintrag {
  /** Pfad im ZIP, mit "/" getrennt. */
  name: string;
  groesse: number;
  crc: number;
  datum?: Date;
  inhalt: () => Promise<ReadableStream<Uint8Array> | Uint8Array | null>;
}

const GRENZE = 0xffffffff;
const enc = new TextEncoder();

/** Kleiner Eintrag aus Text oder Bytes (objekt.json, Anleitung). */
export function zipText(name: string, text: string | Uint8Array, datum?: Date): ZipEintrag {
  const b = typeof text === "string" ? enc.encode(text) : text;
  return { name, groesse: b.byteLength, crc: crc32(b), datum, inhalt: async () => b };
}

function dosZeit(d: Date) {
  const jahr = Math.max(1980, d.getFullYear());
  return {
    zeit: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    datum: ((jahr - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

class Puffer {
  private b: Buffer;
  private i = 0;
  constructor(n: number) { this.b = Buffer.alloc(n); }
  u16(v: number) { this.b.writeUInt16LE(v, this.i); this.i += 2; return this; }
  u32(v: number) { this.b.writeUInt32LE(v >>> 0, this.i); this.i += 4; return this; }
  u64(v: number) { this.b.writeBigUInt64LE(BigInt(v), this.i); this.i += 8; return this; }
  bytes(x: Uint8Array) { this.b.set(x, this.i); this.i += x.byteLength; return this; }
  get daten() { return new Uint8Array(this.b.buffer, this.b.byteOffset, this.i); }
}

interface Plan {
  e: ZipEintrag;
  name: Uint8Array;
  versatz: number;
  gross: boolean; // Größe braucht ZIP64
  kopf: number; // Länge des lokalen Kopfes
}

function lokalerKopf(p: Plan, zeit: { zeit: number; datum: number }) {
  const extra = p.gross ? 20 : 0;
  const b = new Puffer(30 + p.name.byteLength + extra)
    .u32(0x04034b50).u16(p.gross ? 45 : 20).u16(0x0800).u16(0)
    .u16(zeit.zeit).u16(zeit.datum).u32(p.e.crc)
    .u32(p.gross ? GRENZE : p.e.groesse).u32(p.gross ? GRENZE : p.e.groesse)
    .u16(p.name.byteLength).u16(extra).bytes(p.name);
  if (p.gross) b.u16(0x0001).u16(16).u64(p.e.groesse).u64(p.e.groesse);
  return b.daten;
}

function zentralerEintrag(p: Plan, zeit: { zeit: number; datum: number }) {
  const weitOffset = p.versatz >= GRENZE;
  const felder = (p.gross ? 2 : 0) + (weitOffset ? 1 : 0);
  const extra = felder ? 4 + felder * 8 : 0;
  const zip64 = p.gross || weitOffset;
  const b = new Puffer(46 + p.name.byteLength + extra)
    .u32(0x02014b50).u16(zip64 ? 45 : 20).u16(zip64 ? 45 : 20).u16(0x0800).u16(0)
    .u16(zeit.zeit).u16(zeit.datum).u32(p.e.crc)
    .u32(p.gross ? GRENZE : p.e.groesse).u32(p.gross ? GRENZE : p.e.groesse)
    .u16(p.name.byteLength).u16(extra).u16(0).u16(0).u16(0).u32(0)
    .u32(weitOffset ? GRENZE : p.versatz).bytes(p.name);
  if (felder) {
    b.u16(0x0001).u16(felder * 8);
    if (p.gross) b.u64(p.e.groesse).u64(p.e.groesse);
    if (weitOffset) b.u64(p.versatz);
  }
  return b.daten;
}

function ende(anzahl: number, cdGroesse: number, cdVersatz: number) {
  const zip64 = anzahl >= 0xffff || cdGroesse >= GRENZE || cdVersatz >= GRENZE;
  const teile: Uint8Array[] = [];
  if (zip64) {
    teile.push(new Puffer(56).u32(0x06064b50).u64(44).u16(45).u16(45).u32(0).u32(0).u64(anzahl).u64(anzahl).u64(cdGroesse).u64(cdVersatz).daten);
    teile.push(new Puffer(20).u32(0x07064b50).u32(0).u64(cdVersatz + cdGroesse).u32(1).daten);
  }
  teile.push(
    new Puffer(22).u32(0x06054b50).u16(0).u16(0)
      .u16(zip64 ? 0xffff : anzahl).u16(zip64 ? 0xffff : anzahl)
      .u32(zip64 ? GRENZE : cdGroesse).u32(zip64 ? GRENZE : cdVersatz).u16(0).daten,
  );
  return teile;
}

/** Baut das ZIP. Gibt die genaue Länge in Bytes und den Datenstrom zurück. */
export function zip(eintraege: ZipEintrag[]): { laenge: number; strom: ReadableStream<Uint8Array> } {
  const jetzt = new Date();
  const plaene: Plan[] = [];
  let versatz = 0;
  for (const e of eintraege) {
    const name = enc.encode(e.name);
    const gross = e.groesse >= GRENZE;
    const kopf = 30 + name.byteLength + (gross ? 20 : 0);
    plaene.push({ e, name, versatz, gross, kopf });
    versatz += kopf + e.groesse;
  }
  const zeiten = plaene.map((p) => dosZeit(p.e.datum ?? jetzt));
  const zentral = plaene.map((p, i) => zentralerEintrag(p, zeiten[i]));
  const cdGroesse = zentral.reduce((n, z) => n + z.byteLength, 0);
  const schluss = ende(plaene.length, cdGroesse, versatz);
  const laenge = versatz + cdGroesse + schluss.reduce((n, z) => n + z.byteLength, 0);

  async function* teile(): AsyncGenerator<Uint8Array> {
    for (let i = 0; i < plaene.length; i++) {
      const p = plaene[i];
      yield lokalerKopf(p, zeiten[i]);
      const inhalt = await p.e.inhalt();
      if (!inhalt) throw new Error(`Datei fehlt: ${p.e.name}`);
      let n = 0;
      if (inhalt instanceof Uint8Array) {
        n = inhalt.byteLength;
        yield inhalt;
      } else {
        const leser = inhalt.getReader();
        for (;;) {
          const { done, value } = await leser.read();
          if (done) break;
          n += value.byteLength;
          if (n > p.e.groesse) break;
          yield value;
        }
        leser.releaseLock();
      }
      if (n !== p.e.groesse) throw new Error(`Größe stimmt nicht: ${p.e.name}`);
    }
    for (const z of zentral) yield z;
    for (const z of schluss) yield z;
  }

  const it = teile();
  const strom = new ReadableStream<Uint8Array>({
    async pull(c) {
      try {
        const { done, value } = await it.next();
        if (done) c.close();
        else c.enqueue(value);
      } catch (e) {
        c.error(e);
      }
    },
    async cancel() {
      await it.return(undefined);
    },
  });
  return { laenge, strom };
}
