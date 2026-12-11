// Flurstück am Punkt aus dem Liegenschaftskataster (ALKIS, ohne Eigentümer): je Land ein offener Dienst (Register LAENDER).
// Geprüft am 10. Dezember 2026 (docs/recherche/flurstueck.md). Bayern bietet keinen offenen Dienst.
import { kreisAt, geduldig } from './core.js';
import { utm, saetzeAusGml } from './bebauungsplan.js';

const t = (s) => { const v = String(s == null ? '' : s).replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); return v && !/^null$/i.test(v) ? v : null; };
const zahl = (s) => { const n = Number(String(s == null ? '' : s).replace(',', '.')); return Number.isFinite(n) && n > 0 ? Math.round(n) : null; };
const ohneNull = (s) => { const v = t(s); return v ? v.replace(/^Flur\s+/i, '').replace(/^0+(?=\d)/, '') : null; };
// „Art;Fläche|Art;Fläche“ aus dem vereinfachten ALKIS-Schema
export function nutzungAusText(s) {
  const v = t(s); if (!v) return null;
  const aus = v.split('|').map((x) => { const [art, fl] = x.split(';'); const a = t(String(art || '').replace(/\(funktion:[^)]*\)/g, '').replace(/^(\S+)\s*\/\s*\1$/i, '$1')); return a ? { art: a, flaeche_m2: zahl(fl) } : null; }).filter(Boolean);
  return aus.length ? aus : null;
}
// Flurstückskennzeichen: Land (2), Gemarkung (4), Flur (3), Zähler (5), Nenner (4)
export function ausKennzeichen(k) { const m = String(k || '').match(/^(\d{2})(\d{4})(\d{3}|_{3})(\d{5})(\d{4}|_{4})/); return m ? { gemarkung_schluessel: m[1] + m[2], flur: /^\d+$/.test(m[3]) ? String(+m[3]) : null, nummer: String(+m[4]) + (/^\d+$/.test(m[5]) && +m[5] ? '/' + +m[5] : '') } : {}; }
// ein Datensatz (Feldnamen je Land verschieden) -> einheitliche Angaben; Felder wie Buchungsblatt werden nicht übernommen
export function flurstueckAus(p0) {
  const p = Object.fromEntries(Object.entries(p0 || {}).map(([k, v]) => [k.toLowerCase(), v])), kz = t(p.flstkennz || p.fsko || p.flurstueckskennzeichen || p.nationalcadastralreference), k = ausKennzeichen(kz);
  const zae = t(p.flstnrzae || p.zae || p.zaehler), nen = t(p.flstnrnen || p.nen || p.nenner);
  const nummer = t(p.flurstnr) || t(p.flurstueckstext) || (zae ? String(zae).replace(/^0+(?=\d)/, '') + (nen && +nen ? '/' + String(nen).replace(/^0+(?=\d)/, '') : '') : null) || k.nummer || t(p.label);
  const flur = ohneNull(p.flur || p.fln || p.flurnummer) || k.flur;
  if (!kz && !nummer) return null;
  return { kennzeichen: kz ? kz.replace(/_+$/, '') : null, gemarkung: t(p.gemarkung || p.namgmk || p.gemarkung_name), gemarkung_schluessel: t(p.gemaschl) || k.gemarkung_schluessel || null, flur: flur && flur !== '0' ? flur : null, flurstueck: nummer,
    flaeche_m2: zahl(p.flaeche || p.afl || p.amtliche_flaeche || p.areavalue), gemeinde: t(p.gemeinde || p.namgem || p.gemeinde_name), lage: t(p.lagebeztxt), nutzung: nutzungAusText(p.tntxt) };
}
const inRing = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const inGeo = (g, x, y) => { if (!g) return false; const P = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; return P.some((p) => p.reduce((c, r) => (inRing(r, x, y) ? !c : c), false)); };
export const ausJson = (j, x, y) => ((j && j.features) || []).filter((f) => inGeo(f.geometry, x, y)).map((f) => flurstueckAus(f.properties)).filter(Boolean);
export const ausGml = (xml, x, y) => saetzeAusGml(String(xml || '').replace(/<((?:\w+:)?areaValue)\s[^>]*>/g, '<$1>'), x, y).filter((o) => o.liegt).map(flurstueckAus).filter(Boolean);

const wfs = (basis, typ, epsg, json) => ({ epsg, json, url: (x, y) => `${basis}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=${typ}&COUNT=10&SRSNAME=urn:ogc:def:crs:EPSG::${epsg}&BBOX=${(x - 1).toFixed(2)},${(y - 1).toFixed(2)},${(x + 1).toFixed(2)},${(y + 1).toFixed(2)},urn:ogc:def:crs:EPSG::${epsg}${json ? '&OUTPUTFORMAT=application/json' : ''}` });
const api = (basis) => ({ json: true, url: (x, y) => `${basis}?f=json&limit=10&bbox=${(x - 0.00001).toFixed(6)},${(y - 0.00001).toFixed(6)},${(x + 0.00001).toFixed(6)},${(y + 0.00001).toFixed(6)}` });
export const LAENDER = {
  '05': { land: 'Nordrhein-Westfalen', ...api('https://ogc-api.nrw.de/lika/v1/collections/flurstueck/items'), quelle: 'Land NRW, Geobasis NRW', lizenz: 'dl-de/zero-2-0' },
  '02': { land: 'Hamburg', ...api('https://api.hamburg.de/datasets/v1/alkis_vereinfacht/collections/Flurstueck/items'), ersatz: wfs('https://geodienste.hamburg.de/WFS_HH_ALKIS_vereinfacht', 'ave:Flurstueck', 25832), quelle: 'Freie und Hansestadt Hamburg, Landesbetrieb Geoinformation und Vermessung (LGV)', lizenz: 'dl-de/by-2-0' },
  '11': { land: 'Berlin', ...wfs('https://gdi.berlin.de/services/wfs/alkis_flurstuecke', 'alkis_flurstuecke:flurstuecke', 25833, true), quelle: 'Geoportal Berlin, ALKIS Flurstücke', lizenz: 'dl-de/zero-2-0', ohne_nutzung: true },
  '12': { land: 'Brandenburg', ...wfs('https://isk.geobasis-bb.de/ows/alkis_vereinf_wfs', 'ave:Flurstueck', 25833), quelle: 'GeoBasis-DE/LGB', lizenz: 'dl-de/by-2-0' },
  '14': { land: 'Sachsen', ...wfs('https://geodienste.sachsen.de/aaa/public_alkis/vereinf/wfs', 'ave:Flurstueck', 25833), quelle: 'Landesamt für Geobasisinformation Sachsen (GeoSN)', lizenz: 'kostenfrei mit Quellenangabe (laut Dienst; Weiterverwendung laut Metadaten uneingeschränkt)' },
  '16': { land: 'Thüringen', ...wfs('https://www.geoproxy.geoportal-th.de/geoproxy/services/adv_alkis_wfs', 'ave:Flurstueck', 25832), quelle: '© GDI-Th', lizenz: 'CC BY 4.0' },
  '06': { land: 'Hessen', ...wfs('https://www.gds.hessen.de/wfs2/aaa-suite/cgi-bin/alkis/vereinf/wfs', 'ave:Flurstueck', 25832), quelle: 'Hessische Verwaltung für Bodenmanagement und Geoinformation', lizenz: 'Nutzung ohne Einschränkung oder Bedingung erlaubt (§ 18 HVGG)', ohne_nutzung: true },
  '15': { land: 'Sachsen-Anhalt', ...wfs('https://www.geodatenportal.sachsen-anhalt.de/wss/service/ST_LVermGeo_ALKIS_WFS_OpenData/guest', 'ave:Flurstueck', 25832), quelle: '© GeoBasis-DE / LVermGeo ST', lizenz: 'dl-de/by-2-0' },
  '03': { land: 'Niedersachsen', ...wfs('https://opendata.lgln.niedersachsen.de/doorman/noauth/alkis_wfs_einfach', 'ave:Flurstueck', 25832), quelle: 'LGLN', mitJahr: true, lizenz: 'CC BY 4.0' },
  '13': { land: 'Mecklenburg-Vorpommern', ...wfs('https://www.geodaten-mv.de/dienste/alkis_wfs_einfach', 'ave:Flurstueck', 25833), quelle: '© GeoBasis-DE/M-V', mitJahr: true, lizenz: 'CC BY 4.0' },
  '07': { land: 'Rheinland-Pfalz', ...wfs('https://www.geoportal.rlp.de/registry/wfs/519', 'ave:Flurstueck', 25832), quelle: '©GeoBasis-DE / LVermGeoRP', mitJahr: true, lizenz: 'dl-de/by-2-0' },
  '10': { land: 'Saarland', ...api('https://geoportal.saarland.de/spatial-objects/414/collections/ALKIS_ALKIS_WFS_ohne_Eig:Flurstueck/items'), quelle: '© GeoBasis DE/LVGL-SL', mitJahr: true, lizenz: 'dl-de/by-2-0' },
  '08': { land: 'Baden-Württemberg', ...wfs('https://owsproxy.lgl-bw.de/owsproxy/wfs/WFS_LGL-BW_ALKIS', 'nora:v_al_flurstueck', 25832, true), quelle: 'LGL-BW', mitJahr: true, lizenz: 'dl-de/by-2-0', ohne_nutzung: true },
  '04': { land: 'Bremen', ...wfs('https://geodienste.bremen.de/wfs_hduk2958loah3976niun', 'app:flurstuecke', 25832), quelle: 'Landesamt GeoInformation Bremen', lizenz: 'CC BY 4.0' },
  '01': { land: 'Schleswig-Holstein', ...wfs('https://service.gdi-sh.de/SH_INSPIREDOWNLOAD_AI_CP_ALKIS', 'cp:CadastralParcel', 25832), quelle: '© GeoBasis-DE/LVermGeo SH', lizenz: 'CC BY 4.0', ohne_nutzung: true, grenze: 'Der offene Dienst des Landes nennt nur Kennzeichen und Fläche, nicht den Namen der Gemarkung.' },
};
export const OHNE = { '09': 'Bayern: Die Flurstücksdienste der Vermessungsverwaltung verlangen eine Anmeldung und sind gebührenpflichtig; offen ist nur ein Kartenbild ohne Flurstücksnummern.' };
export const HINWEIS = 'Auszug aus dem Liegenschaftskataster ohne Eigentümerangaben, abgefragt beim Dienst des Landes; kein amtlicher Auszug. Verbindliche Auskunft geben das Katasteramt und das Grundbuchamt.';

export async function flurstueckAm(ctx, lon, lat, holen = fetch) {
  holen = geduldig(holen);
  const r = await ctx.env.ASSETS.fetch(new URL('/data/kreise_geo.json', ctx.request.url)); if (!r.ok) throw new Error('Kreisgrenzen fehlen');
  const ags = kreisAt(await r.json(), lon, lat), L = ags && LAENDER[ags.slice(0, 2)];
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  if (!L) return { abgedeckt: false, grund: OHNE[ags.slice(0, 2)] || 'Für dieses Land ist kein offener Dienst eingebunden.' };
  // Ein Land kann einen zweiten Dienst als Ersatzweg nennen (ersatz); dann wartet die erste Abfrage nur acht Sekunden
  const frage = async (D, ms) => { const [x, y] = D.epsg ? utm(lon, lat, D.epsg === 25833 ? 15 : 9) : [lon, lat];
    const a = await holen(D.url(x, y), { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(ms) });
    if (!a.ok) throw new Error('HTTP ' + a.status);
    const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes');
    return D.json ? ausJson(JSON.parse(s), x, y) : ausGml(s, x, y); };
  let liste; if (L.ersatz) { try { liste = await frage(L, 8000); } catch (e) { liste = await frage(L.ersatz, 15000); } } else liste = await frage(L, 20000);
  return { abgedeckt: true, land: L.land, flurstueck: liste[0] || null, weitere: liste.length > 1 ? liste.slice(1) : undefined,
    hinweis: HINWEIS + (L.ohne_nutzung ? ' Die tatsächliche Nutzung nennt der Dienst dieses Landes nicht.' : '') + (L.grenze ? ' ' + L.grenze : ''), quelle: L.quelle + (L.mitJahr ? ' (' + new Date().getFullYear() + ')' : ''), lizenz: L.lizenz };
}
