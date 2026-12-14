// Hamburg: Wärmebedarf des Gebäudeclusters und Baublocks (Wärmekataster) und Wärmepumpenpotenzial der Gebietseinheit am Punkt,
// live aus der OGC-API der Stadt (dl-de/by-2-0, geprüft am 14. Dezember 2026). Teil von v1/waerme.
import { geduldig, inPolygon } from './core.js';
import { laea } from './gitter.js';
import { datei } from './dateien.js';

const API = 'https://api.hamburg.de/datasets/v1/';
const CACHE = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
const enthaelt = (g, x, y) => g && (g.type === 'Polygon' ? inPolygon(g.coordinates, x, y) : g.type === 'MultiPolygon' ? g.coordinates.some((p) => inPolygon(p, x, y)) : false);
const zahl = (v) => (typeof v === 'number' && isFinite(v) ? v : null);

async function amPunkt(holen, pfad, lon, lat) {
  const d = 0.0003, url = `${API}${pfad}/items?f=json&limit=50&bbox=${(lon - d).toFixed(5)},${(lat - d).toFixed(5)},${(lon + d).toFixed(5)},${(lat + d).toFixed(5)}`;
  const r = await geduldig(holen)(url, { cf: CACHE }); if (!r.ok) throw new Error(pfad + ': Status ' + r.status);
  const j = await r.json(); if (!j || !Array.isArray(j.features)) throw new Error(pfad + ': unerwartete Antwort');
  const f = j.features.find((x) => enthaelt(x.geometry, lon, lat)); return f ? f.properties || {} : null;
}

/** Wärmebedarf (unsaniert und nach Sanierung) und Wärmepumpenpotenzial; Teile, die fehlen oder ausfallen, bleiben null. */
export async function hamburgWaermeExtra(lon, lat, holen = fetch) {
  const teile = [
    ['spez_u', 'waermekataster_waermebedarf/collections/nw_spez_geb_unsaniert'], ['spez_s', 'waermekataster_waermebedarf/collections/nw_spez_geb_saniert'],
    ['dichte_u', 'waermekataster_waermebedarf/collections/waermedichte_baubl_unsaniert'], ['dichte_s', 'waermekataster_waermebedarf/collections/waermedichte_baubl_saniert'],
    ['luft', 'waermepumpenpotenzial/collections/luftwaermepumpenpotenzial'], ['erd', 'waermepumpenpotenzial/collections/erdwaermepumpenpotenzial']];
  const erg = await Promise.allSettled(teile.map(([, p]) => amPunkt(holen, p, lon, lat))), w = {}, ausgefallen = [];
  teile.forEach(([k], i) => { if (erg[i].status === 'fulfilled') w[k] = erg[i].value; else ausgefallen.push(k.startsWith('spez') || k.startsWith('dichte') ? 'Wärmekataster' : 'Wärmepumpenpotenzial'); });
  const spez = w.spez_u || w.spez_s ? { gilt_fuer: 'Wohngebäude des Gebäudeclusters', einheit: 'kWh je m² Wohnfläche und Jahr',
    unsaniert: zahl(w.spez_u && w.spez_u.spez_waermebedarf_unsaniert), saniert: zahl(w.spez_s && w.spez_s.spez_waermebedarf_saniert),
    wohnflaeche_m2: zahl((w.spez_u || w.spez_s).beheizte_wohnflaeche ?? (w.spez_u || w.spez_s).wohnflaeche), anzahl_einheiten: zahl((w.spez_u || w.spez_s).anzahl_einheiten) } : null;
  const db = w.dichte_u || w.dichte_s, dichte = db ? { gilt_fuer: 'Baublock ' + (db.baublocknr || ''), einheit: 'kWh je m² Baublockfläche und Jahr',
    unsaniert: zahl(w.dichte_u && w.dichte_u.waermedichte_im_baublock_unsanierte_geb),
    saniert: zahl(w.dichte_s && (w.dichte_s.waermedichte_im_baublock_sanierte_geb ?? w.dichte_s.waermedichte_im_baublock_saniert)) } : null;
  const wp = w.luft || w.erd ? { gilt_fuer: 'Gebietseinheit ' + ((w.luft || w.erd).gebietskennung ?? ''), einheit: 'Anteil der Gebäude in Prozent, die theoretisch mit dieser Wärmepumpe beheizt werden könnten',
    luft_prozent: zahl(w.luft && w.luft.potenzial_luftwaermepumpen), erdwaerme_prozent: zahl(w.erd && w.erd.potenzial_erdwaermepumpen),
    rechner: 'https://www.hamburg.de/go/993704', hinweis: 'Erster Anhaltspunkt, ersetzt nicht die Planung vor Ort durch ein Fachunternehmen; auch bei geringem Potenzial kann ein einzelnes Gebäude geeignet sein (Angabe der Stadt).' } : null;
  return { waermebedarf: spez || dichte ? { wohngebaeude: spez, baublock: dichte, hinweis: 'Nutzwärmebedarf für Heizung und Warmwasser aus dem Wärmekataster Hamburg. „Unsaniert“: ohne wärmetechnische Modernisierung außer Fenstertausch; „saniert“: konventionelle Sanierung aller Gebäude nach EnEV 2014. Rechenwerte für Gebäudegruppen, kein Verbrauch eines einzelnen Hauses.' } : null,
    waermepumpe: wp, quellen_hamburg: { quelle: 'Freie und Hansestadt Hamburg, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft: Wärmekataster Wärmebedarf und Wärmepumpenpotenzial (OGC-API)', lizenz: 'dl-de/by-2-0' },
    ausgefallen: [...new Set(ausgefallen)] };
}

// Berlin: Gebäudeeignung für zentrale oder dezentrale Wärmeversorgung 2022 (Umweltatlas, WFS gebaeudeeignung_waerme, dl-de/zero-2-0, geprüft am 14. Dezember 2026)
const BE = 'https://gdi.berlin.de/services/wfs/gebaeudeeignung_waerme?service=WFS&version=2.0.0&request=GetFeature&typeNames=gebaeudeeignung_waerme:a_waermeversorg_gebaeudedaten_2022&count=50&outputFormat=application/json&srsName=EPSG:4326&bbox=';
const ohneTyp = (s) => (s || '').replace(/^Wohngebäude - /, '') || null;
export async function berlinGebaeudeWaerme(lon, lat, holen = fetch) {
  const d = 0.0003, url = BE + `${(lon - d).toFixed(5)},${(lat - d).toFixed(5)},${(lon + d).toFixed(5)},${(lat + d).toFixed(5)},EPSG:4326`;
  const r = await geduldig(holen)(url, { cf: CACHE }); if (!r.ok) throw new Error('Gebäudeeignung Berlin: Status ' + r.status);
  const j = await r.json(); if (!j || !Array.isArray(j.features)) throw new Error('Gebäudeeignung Berlin: unerwartete Antwort');
  const f = j.features.find((x) => enthaelt(x.geometry, lon, lat)), p = f ? f.properties || {} : null;
  const fuss = { hinweis: 'Eignung des Gebäudes für ein zentrales (Wärmenetz) oder dezentrales (Heizung im Haus) Wärmeversorgungssystem nach Nutzwärmebedarf und Lage, 2022, einmal im heutigen Zustand und einmal nach Modernisierung gemäß EnEV 2014; für Nichtwohngebäude die Wärmerelevanz. Planungsgrundlage aus dem Berliner Energie- und Klimaschutzprogramm, keine Zusage eines Anschlusses.',
    quelle: 'Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin, Umweltatlas: Gebäudeeignung für ein zentrales oder dezentrales Wärmeversorgungssystem 2022 (WFS)', lizenz: 'dl-de/zero-2-0' };
  if (!p) return { gefunden: false, ...fuss };
  const wohn = /^Wohngebäude/.test(p.typ_ist || '');
  return { gefunden: true, gebaeudeart: wohn ? 'Wohngebäude' : p.typ_ist || null, eignung_heute: wohn ? ohneTyp(p.typ_ist) : null, eignung_modernisiert: wohn ? ohneTyp(p.typ_mod1) : null,
    waermerelevanz: !wohn && p.k2_w_l ? p.k2_w_l.replace(/^K\d+ - /, '') : null, nutzwaermebedarf_kwh_jahr: zahl(p.nwbz), ...fuss };
}

// Schleswig-Holstein: Wärmebedarfskarte KGE 2019 im 100-m-Gitter (tools/waermesh/build.py, CC BY 4.0 / dl-de/by-2-0)
export async function shWaermeGitter(ctx, lon, lat, gemeinde) {
  const [x, y] = laea(lon, lat), e = Math.floor(x / 100), n = Math.floor(y / 100);
  const [rm, rb] = await Promise.all([datei(ctx, '/data/waermesh/meta.json'), datei(ctx, `/data/waermesh/b/${Math.floor(e / 100)}_${Math.floor(n / 100)}.json`)]);
  if (!rm.ok) throw new Error('Wärmebedarf SH fehlt');
  const meta = await rm.json(), b = rb.ok ? await rb.json() : {}, z = b[`${e % 100}_${n % 100}`] || null, g = gemeinde && meta.gemeinden[gemeinde];
  return { zelle: { gilt_fuer: '100-m-Gitterzelle des Zensus (1 Hektar)', wohngebaeude_mwh_jahr: z ? z[0] : 0, nichtwohngebaeude_mwh_jahr: z ? z[1] : 0, leer: !z },
    gemeinde: g ? { name: g.name, wohngebaeude_mwh_jahr: g.wohngebaeude_mwh, nichtwohngebaeude_mwh_jahr: g.nichtwohngebaeude_mwh } : null,
    hinweis: 'Rechnerischer Wärmebedarf (Heizung und Warmwasser) aller Gebäude in der Hektarzelle, Bezugsjahr 2019, aus der Wärmebedarfskarte des Landes; eine leere Zelle hat keine beheizten Gebäude im Modell. Kein gemessener Verbrauch.',
    quelle: meta.quelle, quelle_url: meta.quelle_url, lizenz: meta.lizenz, stand: meta.stand };
}
