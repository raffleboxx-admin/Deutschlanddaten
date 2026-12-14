// Kleiner ZIP-Leser für Workers: liest das zentrale Verzeichnis und entpackt Einträge (gespeichert oder Deflate).
const inflate = (u8) => new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();

/** Alle Dateien eines ZIP-Archivs als [{ name, text }]; nur Einträge, deren Name zu filter passt. */
export async function zipTexte(buf, filter = () => true) {
  const u8 = new Uint8Array(buf), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let e = u8.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('kein ZIP-Archiv');
  const anzahl = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  const dec = new TextDecoder('utf-8'), aus = [];
  for (let i = 0; i < anzahl; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP-Verzeichnis beschädigt');
    const art = dv.getUint16(p + 10, true), groesse = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), kl = dv.getUint16(p + 32, true), lokal = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + kl;
    if (!filter(name)) continue;
    const start = lokal + 30 + dv.getUint16(lokal + 26, true) + dv.getUint16(lokal + 28, true), daten = u8.subarray(start, start + groesse);
    if (art === 0) aus.push({ name, text: dec.decode(daten) });
    else if (art === 8) aus.push({ name, text: dec.decode(await inflate(daten)) });
  }
  return aus;
}
