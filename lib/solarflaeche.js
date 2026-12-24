// Flächensuche Freiflächen-Solar, Prüfung am Punkt: Zelle des 100-m-Rasters (tools/solar/build.py) mit Streifen an Autobahn und Bahn,
// benachteiligtem Gebiet und Ausschlüssen; dazu am Punkt die Schutzgebiete des BfN, Überschwemmungs- und Wasserschutzgebiete der BfG,
// Globalstrahlung (DWD, 1 km) und das nächste Umspannwerk ab 110 kV (OpenStreetMap). Vorprüfung, keine Aussage über Genehmigung oder Netzanschluss.
import { datei, kreiseGeo } from './dateien.js';
import { kreisAt } from './core.js';
import { laea } from './gitter.js';
import { klimaAm } from './klima.js';
import { gfi, BFN, BFG_AM, SCHUTZ, schutzgebieteAusGeojson, WASSER, wasserAusGeojson } from '../functions/api/v1/standort.js';

const AUSSCHLUSS = [[8, 'Naturschutzgebiet, Nationalpark oder Biosphärenreservat (DLM250)'], [16, 'Truppenübungsplatz (DLM250)'], [32, 'Wald'], [64, 'Gewässer'], [128, 'Siedlung, Gewerbe oder Sport- und Freizeitfläche']];
const BEN_LAND = { 12: 'Brandenburg', '05': 'Nordrhein-Westfalen', 10: 'Saarland' };
const CACHE = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
const json_ = async (ctx, p) => { const r = await datei(ctx, p); return r.ok ? r.json() : null; };
const km = (lon1, lat1, lon2, lat2) => { const k = Math.PI / 180, x = (lon2 - lon1) * k * Math.cos(((lat1 + lat2) / 2) * k), y = (lat2 - lat1) * k; return Math.sqrt(x * x + y * y) * 6371; };

async function entpacken(buf) {
  const u = new Uint8Array(buf); if (u[0] !== 0x1f || u[1] !== 0x8b) return null; // keine gzip-Datei (z. B. Ersatzseite statt Block)
  return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

/** Merkmale einer Zelle aus dem entpackten Block (zwei Byte je Zelle, erst alle Merkmale, dann alle Abstände; Bit 64 des zweiten Bytes:
 *  Natura 2000 aus tools/solar/natura.py). */
const RICHTUNG = ['eben', 'Nord', 'Nordost', 'Ost', 'Südost', 'Süd', 'Südwest', 'West', 'Nordwest'];
export function zelle(block, n, pos) {
  const m = block[pos], d = block[n + pos], h = block.length >= 4 * n ? block[2 * n + pos] : 255, r = block.length >= 4 * n ? block[3 * n + pos] : 255;
  return { in_deutschland: (d & 128) > 0, streifen_500m: (m & 1) > 0, streifen_200m: (m & 2) > 0, benachteiligt: (m & 4) > 0,
    ausschluesse: [...(d & 64 ? ['FFH- oder Vogelschutzgebiet (Natura 2000)'] : []), ...AUSSCHLUSS.filter(([b]) => m & b).map(([, t]) => t)], abstand_100m: d & 31, naechste: d & 32 ? 'Bahnstrecke' : 'Autobahn',
    neigung_prozent: h === 255 ? null : h / 2, ausrichtung: r === 255 ? null : RICHTUNG[r & 15] || null, landschaftsschutz: r === 255 ? null : (r & 16) > 0 };
}

/** Nächstes Umspannwerk aus der Liste [lon, lat, kV, Name]. */
export function naechstesUmspannwerk(liste, lon, lat) {
  let best = null; for (const u of liste) { const d = km(lon, lat, u[0], u[1]); if (!best || d < best[1]) best = [u, d]; }
  return best ? { name: best[0][3], spannung_kv: best[0][2], entfernung_km: Math.round(best[1] * 10) / 10, lon: best[0][0], lat: best[0][1] } : null;
}

export async function solarflaecheAm(ctx, lon, lat, holen = fetch) {
  const meta = await json_(ctx, '/data/solarflaeche/meta.json'); if (!meta) throw new Error('Daten der Flächensuche fehlen');
  const R = meta.raster, [x, y] = laea(lon, lat), cx = Math.floor((x - R.x0) / R.zelle_m), cy = Math.floor((y - R.y0) / R.zelle_m);
  const fuss = { hinweis: meta.hinweis, quellen: meta.quellen, abgerufen: meta.abruf };
  if (cx < 0 || cy < 0 || cx >= R.spalten || cy >= R.zeilen) return { gefunden: false, grund: 'Der Punkt liegt außerhalb Deutschlands.', ...fuss };
  const r = await datei(ctx, `/data/solarflaeche/b/${Math.floor(cx / R.block)}_${Math.floor(cy / R.block)}.bin.gz`);
  const block = r.ok ? await entpacken(await r.arrayBuffer()) : null;
  const z = block ? zelle(block, R.block * R.block, (cy % R.block) * R.block + (cx % R.block)) : null;
  if (!z || !z.in_deutschland) return { gefunden: false, grund: 'Der Punkt liegt außerhalb Deutschlands.', ...fuss };
  const land = (kreisAt(await kreiseGeo(ctx), lon, lat) || '').slice(0, 2), benLand = BEN_LAND[land] || null;
  const live = (url, lies) => holen(url, { signal: AbortSignal.timeout(6000), cf: CACHE }).then(async (x) => { if (!x.ok) throw new Error(x.status); const j = await x.json(); if (!Array.isArray(j.features)) throw new Error('unerwartet'); return lies(j); }).catch(() => ({ fehler: 'Der Dienst antwortet gerade nicht.' }));
  const [schutz, wasser, klima, uw] = await Promise.all([
    live(gfi(BFN, lon, lat, Object.keys(SCHUTZ).join(','), 'application/geo+json').replace('FEATURE_COUNT=10', 'FEATURE_COUNT=30'), schutzgebieteAusGeojson),
    live(gfi(BFG_AM, lon, lat, Object.keys(WASSER).join(','), 'application/geo+json'), wasserAusGeojson),
    klimaAm(ctx, lon, lat).catch(() => null),
    json_(ctx, '/data/solarflaeche/umspannwerke.json'),
  ]);
  const gs = klima && klima.werte && klima.werte.globalstrahlung_jahr;
  const kulisse = z.streifen_500m || (benLand && z.benachteiligt);
  // Schutzgebiete am Punkt (BfN), die Solarparks in der Regel ausschließen; Landschaftsschutz und Naturpark bleiben Hinweis
  const amPunkt = schutz && !schutz.fehler ? (schutz.gebiete || []).filter((g) => /Naturschutzgebiet|Nationalpark|Naturmonument|FFH|Vogelschutz/.test(g.art)).map((g) => g.art + (g.name ? ' „' + g.name + '“' : '')) : [];
  const ergebnis = !kulisse ? 'ausserhalb_kulisse' : z.ausschluesse.length || amPunkt.length ? 'kulisse_mit_ausschluss' : 'in_kulisse';
  return {
    gefunden: true, gilt_fuer: 'Rasterzelle 100 m × 100 m, Übersichtsdaten 1:250.000',
    ergebnis, ergebnis_text: { in_kulisse: 'Diese Fläche (100 × 100 m) liegt dort, wo Solarparks nach dem Erneuerbare-Energien-Gesetz gefördert werden können, und nichts von dem, was hier geprüft wird, steht dagegen (Schutzgebiet, Wald, Gewässer, Siedlung)' + (schutz && schutz.fehler ? '; die Schutzgebiete am Punkt ließen sich gerade nicht prüfen.' : '.') + (wasser && !wasser.fehler && (wasser.gebiete || []).length ? ' Zu beachten: ' + wasser.gebiete.map((g) => g.art).join(', ') + ' (schließt einen Solarpark nicht aus, kann aber Auflagen bringen).' : ''), kulisse_mit_ausschluss: 'Diese Fläche (100 × 100 m) liegt zwar dort, wo Solarparks nach dem Erneuerbare-Energien-Gesetz gefördert werden können, aber hier steht etwas dagegen: ' + [...z.ausschluesse, ...amPunkt].join(', ') + '.', ausserhalb_kulisse: 'Diese Fläche (100 × 100 m) liegt nicht im Streifen von 500 m an einer Autobahn oder Bahnstrecke' + (benLand ? ' und nicht in einem landwirtschaftlich benachteiligten Gebiet; in den hier geprüften Förderflächen liegt sie damit nicht.' : '; ob sie in einem landwirtschaftlich benachteiligten Gebiet liegt, hat dieses Land nicht als offene Daten veröffentlicht.') }[ergebnis],
    kulisse: {
      streifen_500m: z.streifen_500m, streifen_200m: z.streifen_200m,
      abstand_m: z.abstand_100m >= 31 ? null : z.abstand_100m * 100, abstand_text: z.abstand_100m >= 31 ? 'weiter als 3 km' : (z.abstand_100m === 0 ? 'unter 100 m' : 'rund ' + z.abstand_100m * 100 + ' m'), naechster_verkehrsweg: z.naechste,
      benachteiligt: benLand ? z.benachteiligt : null, benachteiligt_hinweis: !benLand ? 'Die benachteiligten Gebiete dieses Landes sind nicht als offene Daten verfügbar.' : z.benachteiligt ? 'Liegt in einem landwirtschaftlich benachteiligten Gebiet (' + benLand + '); ob das Land Solarparks dort fördert, regelt seine Freiflächenverordnung.' : 'Liegt nicht in einem landwirtschaftlich benachteiligten Gebiet (' + benLand + ').',
    },
    ausschluesse: z.ausschluesse, ausschluesse_am_punkt: amPunkt,
    landschaftsschutz: z.landschaftsschutz == null ? null : { im_gebiet: z.landschaftsschutz, hinweis: z.landschaftsschutz ? 'Liegt in einem Landschaftsschutzgebiet (EEA, Meldung Deutschlands). Ob ein Solarpark zulässig ist, regelt die Schutzverordnung; Auskunft gibt die untere Naturschutzbehörde.' : 'Kein Landschaftsschutzgebiet in der Meldung Deutschlands an die EEA.', quelle: 'EEA, Nationally designated areas (CDDA)', lizenz: 'CC BY 4.0' },
    schutzgebiete: schutz, wasser,
    hang: z.neigung_prozent == null ? null : { neigung_prozent: z.neigung_prozent, ausrichtung: z.ausrichtung, gilt_fuer: 'Übersicht aus dem 200-m-Geländemodell; steile Böschungen und kleine Kuppen fehlen', quelle: 'BKG, DGM200, eigene Berechnung', lizenz: 'dl-de/by-2-0' },
    globalstrahlung: gs && gs.wert != null ? { kwh_je_m2_jahr: gs.wert, gilt_fuer: '1-km-Zelle, Mittel 1991–2020', quelle: 'Deutscher Wetterdienst, CC BY 4.0' } : null,
    umspannwerk: uw ? { ...naechstesUmspannwerk(uw.umspannwerke, lon, lat), hinweis: 'Luftlinie zum nächsten in OpenStreetMap erfassten Umspannwerk ab 110 kV; ob dort Kapazität frei ist, weiß nur der Netzbetreiber.', quelle: uw.quelle, lizenz: uw.lizenz } : null,
    ...fuss,
  };
}
