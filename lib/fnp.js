// Flächennutzungsplan am Punkt: was die Gemeinde dort darstellt (Wohnbaufläche, gemischte Baufläche, Grün, Landwirtschaft …).
// Offen nur in zwei Ländern (Recherche docs/recherche/flaechensuche-2026-12.md):
// - Schleswig-Holstein: XPlanung-WFS des Landes (WFS_SH_PLANUNG, dl-de/by-2-0 laut Fees), Flächen der Darstellung; rund 90 Pläne.
// - Mecklenburg-Vorpommern: Bauleitplan-WFS (dl-de/by-2-0 laut AccessConstraints), nur der Geltungsbereich mit Link ins Bauportal MV.
import { geduldig } from './core.js';

const CF = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
const box = (lon, lat, d = 0.00003) => `${(lat - d).toFixed(6)},${(lon - d).toFixed(6)},${(lat + d).toFixed(6)},${(lon + d).toFixed(6)},urn:ogc:def:crs:EPSG::4326`;
const ent = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

// Texte zu den XPlanung-Werten (Codeliste XP_AllgArtDerBaulNutzung und Klassennamen)
const ART = { Wohnbauflaeche: 'Wohnbaufläche', GemischteBauflaeche: 'gemischte Baufläche', GewerblicheBauflaeche: 'gewerbliche Baufläche', SonderBauflaeche: 'Sonderbaufläche', Sonstiges: 'sonstige Baufläche' };
const KLASSE = { FP_Gruen: 'Grünfläche', FP_LandwirtschaftsFlaeche: 'Fläche für die Landwirtschaft', FP_WaldFlaeche: 'Wald', FP_Gemeinbedarf: 'Fläche für den Gemeinbedarf', FP_Strassenverkehr: 'Verkehrsfläche', FP_Gewaesser: 'Wasserfläche', FP_VerEntsorgung: 'Fläche für Ver- und Entsorgung', FP_SpielSportanlage: 'Spiel- und Sportanlage' };
const TYPEN_SH = ['FP_BebauungsFlaeche', ...Object.keys(KLASSE)].map((t) => 'xplan:' + t).join(',');

export function shAusGml(s) {
  s = String(s || ''); if (!/FeatureCollection/.test(s)) throw new Error('unerwartete Antwort');
  const aus = [];
  for (const m of s.matchAll(/<wfs:member>\s*<xplan:(FP_\w+)[\s\S]*?<\/xplan:\1>/g)) {
    const t = (n) => ent((m[0].match(new RegExp('<xplan:' + n + '>([^<]*)</xplan:' + n + '>')) || [])[1]);
    const art = m[1] === 'FP_BebauungsFlaeche' ? (ART[t('allgArtDerBaulNutzungWert')] || 'Baufläche') : KLASSE[m[1]] || m[1];
    aus.push({ darstellung: art, plan: t('xpPlanName') || null, stand: t('wmsSortDate') || null });
  }
  return aus;
}

export function mvAusGml(s) {
  s = String(s || ''); if (!/FeatureCollection/.test(s)) throw new Error('unerwartete Antwort');
  return [...s.matchAll(/<sm:F_Plan_wfs>[\s\S]*?<\/sm:F_Plan_wfs>/g)].map((m) => {
    const t = (n) => ent((m[0].match(new RegExp('<sm:' + n + '>([^<]*)</sm:' + n + '>')) || [])[1]);
    const link = t('link');
    return { plan: t('anzeigename').replace(/\s+Nr\.\s*0$/, '') || null, rechtsstand: t('rechtsstand_text') || null, link: /^https:\/\//.test(link) ? link : null };
  });
}

const LAENDER = {
  '01': { land: 'Schleswig-Holstein', url: (lon, lat) => `https://service.gdi-sh.de/WFS_SH_PLANUNG?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=${TYPEN_SH}&COUNT=10&BBOX=${box(lon, lat)}`, lies: shAusGml, art: 'darstellung',
    quelle: 'Land Schleswig-Holstein, Bauleitpläne nach XPlanung (WFS_SH_PLANUNG)', lizenz: 'dl-de/by-2-0', abdeckung: 'Im Dezember 2026 rund 90 Flächennutzungspläne und Änderungen; die Gemeinden liefern nicht vollständig.' },
  '13': { land: 'Mecklenburg-Vorpommern', url: (lon, lat) => `https://www.geodaten-mv.de/dienste/bauleitplan_wfs?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=sm:F_Plan_wfs&COUNT=10&BBOX=${box(lon, lat)}`, lies: mvAusGml, art: 'geltungsbereich',
    quelle: 'Ministerium für Wirtschaft, Infrastruktur, Tourismus und Arbeit MV, Bauleitpläne (bauleitplan_wfs, Bauportal MV)', lizenz: 'dl-de/by-2-0', abdeckung: 'Rund 1.770 Flächennutzungspläne, nur der Geltungsbereich; was der Plan an der Stelle darstellt, steht im verlinkten Plan.' },
};

/** Flächennutzungsplan am Punkt; land ist der zweistellige Landesschlüssel. */
export async function fnpAm(land, lon, lat, holen = fetch) {
  const L = LAENDER[land];
  if (!L) return { abgedeckt: false, grund: 'Flächennutzungspläne gibt es offen am Punkt bisher nur für Schleswig-Holstein und Mecklenburg-Vorpommern. Auskunft gibt die Gemeinde (Bauamt).' };
  const r = await geduldig(holen)(L.url(lon, lat), { headers: { 'user-agent': 'opendata-client' }, cf: CF });
  if (!r.ok) throw new Error('Dienst ' + r.status);
  const t = L.lies(await r.text());
  return { abgedeckt: true, land: L.land, art: L.art, gefunden: t.length > 0, eintraege: t, abdeckung: L.abdeckung, quelle: L.quelle, lizenz: L.lizenz,
    hinweis: 'Der Flächennutzungsplan ist ein vorbereitender Plan: Er stellt dar, wie die Gemeinde ihr Gebiet nutzen will, schafft aber kein Baurecht. Baurecht entsteht durch einen Bebauungsplan oder nach § 34 BauGB im Innenbereich.' };
}
