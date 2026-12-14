// Festlegungen der Regionalpläne am Punkt, bisher nur Bayern: WMS „Regionalplanung“ des Rauminformationssystems Bayern (RISBY),
// CC BY 4.0, Datenquelle Bayerisches Staatsministerium für Wirtschaft, Landesentwicklung und Energie (Lizenz geprüft am 14. Dezember 2026
// im Metadatensatz 24cefad8-66a2-4963-a739-0ba092cc986d des Geoportals Bayern).
import { geduldig, wmsPunkt, kreisAt } from './core.js';
import { kreiseGeo } from './dateien.js';

const BY = 'https://risby.bayern.de/RisGate/servlet/Regionalplanung';
const CACHE = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
// Kennung des Layers -> [Thema, Art der Festlegung]; Vorranggebiete schließen entgegenstehende Nutzungen aus, Vorbehaltsgebiete geben ein besonderes Gewicht in der Abwägung
export const EBENEN = {
  R15TRW_XF: ['Windenergie', 'Vorranggebiet'], R15TBW_XF: ['Windenergie', 'Vorbehaltsgebiet'],
  R11NRB_XF: ['Bodenschätze', 'Vorranggebiet'], R11NBB_XF: ['Bodenschätze', 'Vorbehaltsgebiet'],
  R11NRH_XF: ['Hochwasserschutz', 'Vorranggebiet'], R11NRT_XF: ['Wasserversorgung', 'Vorranggebiet'], R11NBT_XF: ['Wasserversorgung', 'Vorbehaltsgebiet'],
  R11NRN_XF: ['Natur und Landschaft', 'Vorranggebiet'], R11NBL_XF: ['Natur und Landschaft', 'Landschaftliches Vorbehaltsgebiet'],
  R21NRGXF: ['Freiraum', 'Regionaler Grünzug'], R16SLXF: ['Lärmschutz', 'Lärmschutzbereich zur Lenkung der Bauleitplanung'],
  R26SBBXF: ['Siedlung', 'Bereich, der für die Siedlungsentwicklung besonders in Betracht kommt'] };
const ART = { Vorranggebiet: 'Andere raumbedeutsame Nutzungen sind hier ausgeschlossen, soweit sie mit dem Vorrang nicht vereinbar sind.',
  Vorbehaltsgebiet: 'Dieser Belang hat in der Abwägung mit anderen Nutzungen besonderes Gewicht.' };
const HINWEIS = 'Ausgewählte zeichnerische Festlegungen der 18 bayerischen Regionalpläne (Ziele und Grundsätze der Raumordnung) aus dem Rauminformationssystem Bayern; Bezugsmaßstab 1:100.000, daher am Rand einer Fläche unscharf. Verbindlich ist allein die Originalfassung des Regionalplans mit den textlichen Festlegungen. Regionalpläne binden Behörden und Gemeinden bei ihren Planungen, nicht unmittelbar den Einzelnen; für ein Bauvorhaben zählen Bebauungsplan und Baugenehmigung.';

const attr = (s, n) => { const m = s.match(new RegExp(`\\b${n}="([^"]*)"`)); return m ? m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim() : ''; };
/** Festlegungen aus der FeatureInfo-Antwort (ESRI-XML); doppelte Einträge (gleiche Signatur und Name) werden zusammengefasst. */
export function festlegungenAusXml(xml) {
  if (!/<FeatureInfoResponse/.test(xml)) throw new Error('unerwartete Antwort');
  const aus = [], gesehen = new Set();
  for (const m of xml.matchAll(/<FIELDS\b([^>]*)>/g)) {
    const sig = attr(m[1], 'SIGNATUR'), e = EBENEN[sig + '_XF'] || EBENEN[sig + 'XF']; if (!e) continue;
    const name = attr(m[1], 'SUCHNAME'), nr = attr(m[1], 'TEXT'), reg = (attr(m[1], 'PROJEKTNR').match(/^\d+\/(\d\d)/) || [])[1];
    const k = sig + '|' + name + '|' + nr; if (gesehen.has(k)) continue; gesehen.add(k);
    aus.push({ thema: e[0], festlegung: e[1], bezeichnung: name || null, nummer: /\d/.test(nr) ? nr : null, region: reg ? Number(reg) : null, bedeutung: /^Vorranggebiet/.test(e[1]) ? ART.Vorranggebiet : /Vorbehaltsgebiet/.test(e[1]) ? ART.Vorbehaltsgebiet : null });
  }
  const rang = Object.keys(EBENEN).map((k) => EBENEN[k][0]);
  return aus.sort((a, b) => rang.indexOf(a.thema) - rang.indexOf(b.thema));
}

export async function regionalplanAm(ctx, lon, lat, holen = fetch) {
  const kreis = kreisAt(await kreiseGeo(ctx), lon, lat);
  if (!kreis || !kreis.startsWith('09')) return { abgedeckt: false, grund: 'Festlegungen der Regionalpläne sind bisher nur für Bayern eingebunden.' };
  const ebenen = Object.keys(EBENEN).join(','), url = wmsPunkt(BY, ebenen, lon, lat, { format: 'text/xml', anzahl: 30, d: 0.0005 });
  const r = await geduldig(holen)(url, { cf: CACHE }); if (!r.ok) throw new Error('RISBY: Status ' + r.status);
  const f = festlegungenAusXml(await r.text());
  return { abgedeckt: true, land: 'Bayern', anzahl: f.length, festlegungen: f, wind: { vorranggebiet: f.some((x) => x.thema === 'Windenergie' && x.festlegung === 'Vorranggebiet'), vorbehaltsgebiet: f.some((x) => x.thema === 'Windenergie' && x.festlegung === 'Vorbehaltsgebiet') },
    geprueft: Object.values(EBENEN).map((e) => e[0] + ': ' + e[1]), hinweis: HINWEIS,
    quelle: 'Datenquelle: Bayerisches Staatsministerium für Wirtschaft, Landesentwicklung und Energie - www.stmwi.bayern.de (Rauminformationssystem Bayern, Dienst Regionalplanung)', quelle_url: 'https://risby.bayern.de', lizenz: 'CC BY 4.0', abgerufen: new Date().toISOString() };
}
