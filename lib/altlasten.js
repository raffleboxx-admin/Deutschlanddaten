// Altlasten und Verdachtsflächen im Umkreis eines Punkts, aus offenen Diensten der Länder (zurzeit Niedersachsen)
import { kreisAt, geduldig } from './core.js';

export const RADIUS_STANDARD_M = 500, RADIUS_MAX_M = 2000, HOECHSTENS = 15;
const CF = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
const NIBIS = 'https://nibis.lbeg.de/net3/public/ogc.ashx';
const t = (s) => { const x = String(s ?? '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim(); return x && !/^(in bearbeitung|-)$/i.test(x) ? x : null; };
const datum = (s) => { const m = /^(\d{4}-\d{2}-\d{2})/.exec(s || ''); return m ? m[1] : null; };
const zahl = (s) => { const n = Number(String(s ?? '').trim()); return String(s ?? '').trim() !== '' && Number.isFinite(n) ? n : null; };
const tausend = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const link = (s) => { const x = t(s); return x && /^https?:\/\/[^\s"<>]+$/.test(x) ? encodeURI(decodeURI(x)).replace(/^http:\/\/memas02\.lbeg\.de\//, 'https://memas02.lbeg.de/') : null; };

// Ein Eintrag je wfs:member; Lage aus gml:pos „Breite Länge“ (SRSNAME EPSG:4326)
function glieder(xml) {
  if (typeof xml !== 'string' || !/FeatureCollection/.test(xml)) throw new Error('unerwartete Antwort');
  return [...xml.matchAll(/<wfs:member>([\s\S]*?)<\/wfs:member>/g)].map((m) => { const b = m[1], pos = b.match(/<gml:pos>\s*([-\d.]+)\s+([-\d.]+)/); if (!pos) return null;
    return { lat: Number(pos[1]), lon: Number(pos[2]), f: (n) => { const x = b.match(new RegExp('<cls:' + n + '>([^<]*)</cls:' + n + '>')); return x ? x[1] : null; } }; }).filter(Boolean);
}
// Altablagerungen: der Name bleibt weg, weil er Personen- oder Firmennamen enthalten kann; Ort, Kennziffer, Größe, Bewertung und Behörde bleiben
export function niAltablagerungen(xml) {
  return glieder(xml).map(({ lon, lat, f }) => { const e = t(f('Erstbewertung')), z = zahl(e), b = t(f('Bearbeitungsstand')), fl = zahl(f('Fläche_m2')), v = zahl(f('Volumen'));
    return { art: 'Altablagerung', lon, lat, bezeichnung: t(f('ANL_ORT')), kennung: t(f('Standortnummer')),
      angaben: [fl ? 'Fläche ' + tausend(fl) + ' m²' : null, v ? 'Volumen ' + tausend(v) + ' m³' : null, z != null ? 'Erstbewertung ' + z + ' von 100 Punkten' + (z >= 60 ? ' (vorrangiger Erkundungsbedarf laut Karte)' : '') : e, b, t(f('ZuständigeBehörde')) ? 'zuständig: ' + t(f('ZuständigeBehörde')) : null].filter(Boolean),
      stand: datum(f('AKT_DAT')), verweis: link(f('LINK')) }; });
}
export function niRuestung(xml) {
  return glieder(xml).map(({ lon, lat, f }) => ({ art: 'Rüstungsaltlast', lon, lat, bezeichnung: t(f('STANDORT')), kennung: t(f('NRFBERICHT2')),
    angaben: [t(f('BRANCHE'))?.replace(/\.$/, ''), t(f('BELASTUNG')) ? 'Belastung: ' + t(f('BELASTUNG')).replace('Erkennntnisse', 'Erkenntnisse') : null, t(f('HIS_NUTZ')), t(f('HIS_NUTZ2')), t(f('HEU_NUTZ')) ? 'heute: ' + t(f('HEU_NUTZ')) : null, t(f('EMPFEHLUNG')) ? 'Empfehlung: ' + t(f('EMPFEHLUNG')) : null].filter(Boolean),
    stand: null, verweis: null })); // Der Verweis des Dienstes auf die Detailseite führt ins Leere (HTTP 404, geprüft am 11. Dezember 2026)
}
// Bohr- und Ölschlammgruben; Betreiber bleibt weg
export function niSchlammgruben(xml) {
  return glieder(xml).filter(({ f }) => f('FREIGABE_INTERNET') !== 'false').map(({ lon, lat, f }) => ({ art: 'Bohr- oder Ölschlammgrube (Verdachtsfläche)', lon, lat, bezeichnung: [t(f('BEZEICHNUNG')), t(f('GEMEINDE'))].filter(Boolean).join(', ') || null, kennung: t(f('OBJECTID')),
    angaben: [t(f('STATUS_ABBERGV')), t(f('FM_OEBSG')) ? 'Fördermaßnahme: ' + t(f('FM_OEBSG')) : null, t(f('AKT_ZUSTAND')), t(f('INHALT')) ? 'Inhalt: ' + t(f('INHALT')) : null].filter((x, i, a) => x && a.indexOf(x) === i),
    stand: datum(f('UP_DATE')), verweis: null }));
}
// Bodenbelastung am Punkt: Erwartungsflächen (Schwermetalle im Harzvorland, BEB50) und Bodenplanungsgebiete der Städte und Kreise; Wortlaut der Legende
export function niBodenbelastung(s) {
  const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return [...new Set(j.features.map((f) => t((f.properties || {}).LEGENDE)).filter(Boolean))];
}
const box = (lon, lat, r) => { const dy = r / 111320, dx = dy / Math.cos(lat * Math.PI / 180); return [lat - dy, lon - dx, lat + dy, lon + dx].map((v) => v.toFixed(6)).join(','); };
const NI_EBENEN = [['L486', 'Altablagerungen', niAltablagerungen], ['L67', 'Rüstungsaltlasten', niRuestung], ['L750', 'Schlammgrubenverdachtsflächen', niSchlammgruben]];

export const LAENDER = {
  '03': { land: 'Niedersachsen',
    teile: (lon, lat, r) => NI_EBENEN.map(([ebene, name, lies]) => ({ name, lies, url: `${NIBIS}?NodeId=108&Service=WFS&Version=2.0.0&Request=GetFeature&TypeNames=cls:${ebene}&Count=500&SRSNAME=urn:ogc:def:crs:EPSG::4326&BBOX=${box(lon, lat, r)},urn:ogc:def:crs:EPSG::4326` })),
    punkt: (lon, lat) => { const d = 0.0005, e = 'L807,L809,L810,L811,L812,L813'; return `${NIBIS}?PkgId=59&SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&STYLES=&CRS=EPSG:4326&BBOX=${(lat - d).toFixed(5)},${(lon - d).toFixed(5)},${(lat + d).toFixed(5)},${(lon + d).toFixed(5)}&WIDTH=101&HEIGHT=101&I=50&J=50&FEATURE_COUNT=10&LAYERS=${e}&QUERY_LAYERS=${e}&INFO_FORMAT=application/geo%2Bjson`; }, liesPunkt: niBodenbelastung,
    auskunft: 'Altablagerungen sind stillgelegte Deponien und Flächen, auf denen Abfälle abgelagert wurden; die Bodenschutzbehörden liefern sie dem LBEG etwa alle drei Jahre. Rüstungsaltlasten stammen aus der landesweiten Erhebung 1989 bis 1997. Schlammgruben sind Verdachtsflächen der Erdöl- und Erdgasförderung. Bodenbelastung am Punkt: Erwartungsflächen für erhöhte Schwermetallgehalte im Harzvorland und Bodenplanungsgebiete (Hildesheim, Braunschweig, Salzgitter, Landkreise Hildesheim und Goslar); wichtig für den Umgang mit Aushub. Altstandorte (ehemalige Betriebe) und das vollständige Altlastenkataster führen die Landkreise und kreisfreien Städte als untere Bodenschutzbehörde.',
    quelle: () => `NIBIS® Kartenserver (${new Date().getFullYear()}): Altablagerungen, Rüstungsaltlasten, Schlammgrubenverdachtsflächen – Landesamt für Bergbau, Energie und Geologie (LBEG), Hannover`, lizenz: 'CC BY 4.0' },
};
export const OHNE = 'Für dieses Land ist kein offener Dienst mit Altlasten eingebunden. Die Altlastenkataster führen meist die Kreise und kreisfreien Städte; Auskunft gibt die untere Bodenschutzbehörde.';
export const HINWEIS = 'Liste aus dem Dienst des Landes im Umkreis, nach Luftlinie zum Punkt der Erfassung (die Fläche kann größer sein). Kein Eintrag heißt nicht, dass der Boden frei von Belastungen ist. Verbindlich ist die Auskunft der unteren Bodenschutzbehörde.';

export async function altlastenAm(ctx, lon, lat, radius = RADIUS_STANDARD_M, holen = fetch) {
  holen = geduldig(holen);
  const r = await ctx.env.ASSETS.fetch(new URL('/data/kreise_geo.json', ctx.request.url)); if (!r.ok) throw new Error('Kreisgrenzen fehlen');
  const ags = kreisAt(await r.json(), lon, lat), L = ags && LAENDER[ags.slice(0, 2)];
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  if (!L) return { abgedeckt: false, grund: OHNE };
  const teile = L.teile(lon, lat, radius), text = async (u) => { const a = await holen(u, { cf: CF }); if (!a.ok) throw new Error('HTTP ' + a.status); return a.text(); };
  const [pk, ...erg] = await Promise.allSettled([L.punkt ? text(L.punkt(lon, lat)).then(L.liesPunkt) : Promise.resolve(null), ...teile.map(async (x) => x.lies(await text(x.url)))]);
  if (erg.every((x) => x.status !== 'fulfilled')) throw erg[0].reason;
  const rad = Math.PI / 180, ky = 6371000 * rad, kx = ky * Math.cos(lat * rad);
  const alle = erg.flatMap((x) => (x.status === 'fulfilled' ? x.value : [])).map((e) => ({ entfernung_m: Math.round(Math.hypot((e.lon - lon) * kx, (e.lat - lat) * ky)), ...e, lon: Math.round(e.lon * 1e5) / 1e5, lat: Math.round(e.lat * 1e5) / 1e5 }))
    .filter((e) => e.entfernung_m <= radius).sort((a, b) => a.entfernung_m - b.entfernung_m);
  const je = {}; for (const e of alle) je[e.art] = (je[e.art] || 0) + 1;
  return { abgedeckt: true, land: L.land, radius_m: radius, anzahl: alle.length, je_art: je, eintraege: alle.slice(0, HOECHSTENS), bodenbelastung: pk.status === 'fulfilled' ? pk.value : null, ausgefallen: [...erg.map((x, i) => (x.status === 'fulfilled' ? null : teile[i].name)), pk.status === 'fulfilled' ? null : 'Bodenbelastung'].filter(Boolean), hinweis: HINWEIS + ' ' + L.auskunft, quelle: typeof L.quelle === 'function' ? L.quelle() : L.quelle, lizenz: L.lizenz };
}
