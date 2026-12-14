// Festlegungen der Regionalpläne am Punkt. Alle Länder: Windenergiegebiete aus dem Bundesdatensatz des UBA (Block windgebiete, CC0). Nordrhein-Westfalen: Windenergiebereiche aus einer Datei (tools/regionalplan_nw/build.py, dl-de/zero-2-0). Bayern: WMS „Regionalplanung“ des Rauminformationssystems Bayern (RISBY),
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

// Windenergiegebiete aller Länder aus dem Bundesdatensatz des Umweltbundesamts (tools/windgebiete/build.py, CC0): Regionalplanung und Bauleitplanung
const LAND2 = { '01': 'sh', '02': 'hh', '03': 'ni', '04': 'hb', '05': 'nw', '06': 'he', '07': 'rp', '08': 'bw', '09': 'by', '10': 'sl', '11': 'be', '12': 'bb', '13': 'mv', '14': 'sn', '15': 'st', '16': 'th' };
const WIND_LAND = { bb: 'Brandenburg hat nur die Regionalpläne Havelland-Fläming und Uckermark-Barnim gemeldet, je Plan alle Gebiete als ein Eintrag.',
  th: 'Thüringen hat je Regionalplan alle Gebiete als einen Eintrag gemeldet; Mittelthüringen fehlt.', sn: 'Ohne den Planungsverband Oberlausitz-Niederschlesien, dessen Daten nicht im Datensatz stehen.',
  be: 'Für Berlin stehen keine Flächen im Datensatz.' };
const WIND_HINWEIS = 'Windenergiegebiete, die die Länder dem Bund jährlich melden (Bund-Länder-Kooperationsausschuss nach § 98 EEG), Stand 31.12.2025: Gebiete der Regionalplanung und, soweit gemeldet, der Bauleitplanung (Flächennutzungs- und Bebauungspläne der Gemeinden). Laut Umweltbundesamt ohne Anspruch auf Vollständigkeit, Datenlücken besonders bei der Bauleitplanung. Die Flächen sind nicht flurstücksscharf: Regionalpläne gelten im Maßstab 1:50.000 bis 1:100.000, am Rand einer Fläche ist die Lage unscharf. Rechtsverbindlich ist allein der beschlossene Plan.';
const WIND_BEDEUTUNG = (k) => (/^Vorranggebiet/.test(k || '') ? ART.Vorranggebiet + (/Eignung/.test(k) ? ' Außerhalb solcher Gebiete sind Windenergieanlagen in der Regel ausgeschlossen (Eignungswirkung).' : '') : /^Vorbehalt/.test(k || '') ? ART.Vorbehaltsgebiet : /^Eignung/.test(k || '') ? 'Außerhalb der Eignungsgebiete sind Windenergieanlagen in der Regel ausgeschlossen.' : 'Gebiet, das der Plan für Windenergieanlagen ausweist und das Land dem Bund als Windenergiegebiet gemeldet hat.');
/** Windenergiegebiete eines Blocks, deren Fläche den Punkt (Millionstel Grad relativ zur Blockecke) enthält. */
export function windImBlock(daten, x, y) {
  return daten.filter((e) => e[9].some((poly) => inPolygon(poly.map(paare), x, y))).map(([ebene, land, plan, region, gemeinde, kategorie, in_kraft, ha, rotor_out]) => ({ ebene: ebene === 'R' ? 'Regionalplanung' : 'Bauleitplanung', land, plan, region, gemeinde, kategorie, in_kraft, flaeche_ha_eintrag: ha || null, rotor_out }));
}
export async function windgebieteAm(ctx, lon, lat, kz) {
  const r = await datei(ctx, '/data/windgebiete/meta.json'); if (!r.ok) throw new Error('Windenergiegebiete fehlen');
  const m = await r.json(), alle = [], gesehen = new Set();
  for (const { bx, by, daten } of await bloeckeImUmkreis(ctx, '/data/windgebiete/b/', m, lon, lat, 0.5)) for (const e of windImBlock(daten, Math.round((lon - bx) * 1e6), Math.round((lat - by) * 1e6))) { const k = JSON.stringify(e); if (!gesehen.has(k)) { gesehen.add(k); alle.push(e); } }
  const gemeldet = (kz && m.je_land[kz]) || null;
  return { im_windenergiegebiet: alle.length > 0, regionalplanung: alle.filter((e) => e.ebene === 'Regionalplanung'), bauleitplanung: alle.filter((e) => e.ebene === 'Bauleitplanung'),
    gemeldet_vom_land: gemeldet, stand: m.stand,
    hinweis: WIND_HINWEIS + (kz && WIND_LAND[kz] ? ' ' + WIND_LAND[kz] : '') + (gemeldet && !gemeldet.bauleitplanung && kz !== 'be' ? ' Gebiete der Bauleitplanung hat das Land nicht gemeldet.' : '') + ' Das Feld flaeche_ha_eintrag ist die Fläche des gemeldeten Eintrags; manche Länder melden mehrere Gebiete als einen Eintrag.',
    quelle: 'Umweltbundesamt: Ausgewiesene Windenergieflächen der Regional- und Kommunalplanung 2025, nach den Meldungen der Länder', quelle_url: m.quelle_url, lizenz: 'CC0 1.0' };
}
const LANDNAME = { sh: 'Schleswig-Holstein', hh: 'Hamburg', ni: 'Niedersachsen', hb: 'Bremen', he: 'Hessen', rp: 'Rheinland-Pfalz', bw: 'Baden-Württemberg', sl: 'Saarland', be: 'Berlin', bb: 'Brandenburg', mv: 'Mecklenburg-Vorpommern', sn: 'Sachsen', st: 'Sachsen-Anhalt', th: 'Thüringen' };
async function nurWind(ctx, lon, lat, kz) {
  const W = await windgebieteAm(ctx, lon, lat, kz);
  const f = W.regionalplanung.map((e) => ({ thema: 'Windenergie', festlegung: e.kategorie || 'Windenergiegebiet', bezeichnung: /^\d+$/.test(e.plan || '') ? null : e.plan, nummer: /^\d+$/.test(e.plan || '') ? e.plan : null, region: e.region, stand: e.in_kraft ? 'in Kraft seit ' + e.in_kraft.split('-').reverse().join('.') : null, bedeutung: WIND_BEDEUTUNG(e.kategorie) }));
  return { abgedeckt: true, land: LANDNAME[kz], anzahl: f.length, festlegungen: f, wind: { windenergiegebiet: W.im_windenergiegebiet, regionalplanung: W.regionalplanung.length > 0, bauleitplanung: W.bauleitplanung.length > 0 }, windgebiete: W,
    geprueft: ['Windenergie: Gebiete der Regionalplanung und der Bauleitplanung, die das Land dem Bund gemeldet hat'], hinweis: 'Für ' + LANDNAME[kz] + ' sind nur die Windenergiegebiete eingebunden, andere Festlegungen der Regionalpläne nicht. ' + W.hinweis,
    quelle: W.quelle, quelle_url: W.quelle_url, lizenz: W.lizenz, abgerufen: new Date().toISOString() };
}

export async function regionalplanAm(ctx, lon, lat, holen = fetch) {
  const kreis = kreisAt(await kreiseGeo(ctx), lon, lat), kz = kreis && LAND2[kreis.slice(0, 2)];
  if (!kz) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis in Deutschland.' };
  const wind = () => windgebieteAm(ctx, lon, lat, kz).catch(() => ({ fehler: 'Die Windenergiegebiete des Bundesdatensatzes sind gerade nicht lesbar.' }));
  if (kz === 'nw') { const [a, w] = await Promise.all([nordrheinWestfalen(ctx, lon, lat), wind()]); return { ...a, windgebiete: w }; }
  if (kz !== 'by') return nurWind(ctx, lon, lat, kz);
  const wp = wind();
  const ebenen = Object.keys(EBENEN).join(','), url = wmsPunkt(BY, ebenen, lon, lat, { format: 'text/xml', anzahl: 30, d: 0.0005 });
  const r = await geduldig(holen)(url, { cf: CACHE }); if (!r.ok) throw new Error('RISBY: Status ' + r.status);
  const f = festlegungenAusXml(await r.text());
  return { abgedeckt: true, land: 'Bayern', anzahl: f.length, festlegungen: f, wind: { vorranggebiet: f.some((x) => x.thema === 'Windenergie' && x.festlegung === 'Vorranggebiet'), vorbehaltsgebiet: f.some((x) => x.thema === 'Windenergie' && x.festlegung === 'Vorbehaltsgebiet') }, windgebiete: await wp,
    geprueft: Object.values(EBENEN).map((e) => e[0] + ': ' + e[1]), hinweis: HINWEIS,
    quelle: 'Datenquelle: Bayerisches Staatsministerium für Wirtschaft, Landesentwicklung und Energie - www.stmwi.bayern.de (Rauminformationssystem Bayern, Dienst Regionalplanung)', quelle_url: 'https://risby.bayern.de', lizenz: 'CC BY 4.0', abgerufen: new Date().toISOString() };
}
