// Festlegungen der Regionalpläne am Punkt. Nordrhein-Westfalen: Windenergiebereiche aus einer Datei (tools/regionalplan_nw/build.py, dl-de/zero-2-0). Bayern: WMS „Regionalplanung“ des Rauminformationssystems Bayern (RISBY),
// CC BY 4.0, Datenquelle Bayerisches Staatsministerium für Wirtschaft, Landesentwicklung und Energie (Lizenz geprüft am 14. Dezember 2026
// im Metadatensatz 24cefad8-66a2-4963-a739-0ba092cc986d des Geoportals Bayern).
import { geduldig, wmsPunkt, kreisAt, inPolygon } from './core.js';
import { kreiseGeo, datei, bloeckeImUmkreis } from './dateien.js';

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

const HINWEIS_NW = 'Windenergiebereiche der sechs Regionalpläne in Nordrhein-Westfalen, zusammengestellt vom LANUK; andere Festlegungen der Regionalpläne sind nicht enthalten. Rechtsverbindlich ist nur die vom jeweiligen Regionalrat beschlossene zeichnerische Festlegung im Maßstab 1:50.000; am Rand einer Fläche ist die Lage unscharf. Gemeinden können zusätzliche Flächen in Flächennutzungsplänen ausweisen, die hier fehlen. Für ein Bauvorhaben zählen Bebauungsplan und Baugenehmigung.';
const paare = (r) => { const a = []; for (let i = 0; i < r.length; i += 2) a.push([r[i], r[i + 1]]); return a; };
/** Windenergiebereiche eines Blocks, deren Fläche den Punkt (Millionstel Grad relativ zur Blockecke) enthält. */
export function nwImBlock(daten, x, y) {
  return daten.filter((e) => e[3].some((poly) => inPolygon(poly.map(paare), x, y))).map(([region, stand, ha]) => ({ thema: 'Windenergie', festlegung: 'Windenergiebereich', bezeichnung: null, nummer: null, region, stand, flaeche_ha: ha, bedeutung: 'Bereich, den die Regionalplanung für Windenergieanlagen festlegt; dort sind Windenergieanlagen bauplanungsrechtlich privilegiert.' }));
}
async function nordrheinWestfalen(ctx, lon, lat) {
  const r = await datei(ctx, '/data/regionalplan_nw/meta.json'); if (!r.ok) throw new Error('Windenergiebereiche NRW fehlen');
  const m = await r.json(), f = [], gesehen = new Set();
  for (const { bx, by, daten } of await bloeckeImUmkreis(ctx, '/data/regionalplan_nw/b/', m, lon, lat, 1)) for (const e of nwImBlock(daten, Math.round((lon - bx) * 1e6), Math.round((lat - by) * 1e6))) { const k = e.region + '|' + e.flaeche_ha; if (!gesehen.has(k)) { gesehen.add(k); f.push(e); } }
  return { abgedeckt: true, land: 'Nordrhein-Westfalen', anzahl: f.length, festlegungen: f, wind: { windenergiebereich: f.length > 0 }, stand: m.stand_je_region,
    geprueft: ['Windenergie: Windenergiebereich'], hinweis: HINWEIS_NW,
    quelle: 'Landesamt für Natur, Umwelt und Klima NRW (LANUK): Windenergiebereiche der Regionalplanung NRW, nach den Regionalplänen der Bezirksregierungen und des Regionalverbands Ruhr', quelle_url: m.quelle_url, lizenz: 'dl-de/zero-2-0', abgerufen: new Date().toISOString() };
}

export async function regionalplanAm(ctx, lon, lat, holen = fetch) {
  const kreis = kreisAt(await kreiseGeo(ctx), lon, lat);
  if (kreis && kreis.startsWith('05')) return nordrheinWestfalen(ctx, lon, lat);
  if (!kreis || !kreis.startsWith('09')) return { abgedeckt: false, grund: 'Festlegungen der Regionalpläne sind bisher für Bayern und (nur Windenergiebereiche) für Nordrhein-Westfalen eingebunden.' };
  const ebenen = Object.keys(EBENEN).join(','), url = wmsPunkt(BY, ebenen, lon, lat, { format: 'text/xml', anzahl: 30, d: 0.0005 });
  const r = await geduldig(holen)(url, { cf: CACHE }); if (!r.ok) throw new Error('RISBY: Status ' + r.status);
  const f = festlegungenAusXml(await r.text());
  return { abgedeckt: true, land: 'Bayern', anzahl: f.length, festlegungen: f, wind: { vorranggebiet: f.some((x) => x.thema === 'Windenergie' && x.festlegung === 'Vorranggebiet'), vorbehaltsgebiet: f.some((x) => x.thema === 'Windenergie' && x.festlegung === 'Vorbehaltsgebiet') },
    geprueft: Object.values(EBENEN).map((e) => e[0] + ': ' + e[1]), hinweis: HINWEIS,
    quelle: 'Datenquelle: Bayerisches Staatsministerium für Wirtschaft, Landesentwicklung und Energie - www.stmwi.bayern.de (Rauminformationssystem Bayern, Dienst Regionalplanung)', quelle_url: 'https://risby.bayern.de', lizenz: 'CC BY 4.0', abgerufen: new Date().toISOString() };
}
