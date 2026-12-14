// Verkehrsmeldungen Baden-Württemberg (Landesmeldestelle, LMS-BW) aus MobiData BW im Format DATEX II, dl-de/by-2-0.
// Je Meldung Art, Text, Gültigkeit und Lage (Anfang, Ende, Anzeigepunkt). Geprüft am 14. Dezember 2026 (rund 110 Meldungen).
import { massstab } from './dateien.js';

export const URL_DATEX = 'https://api.mobidata-bw.de/datasets/traffic/incidents/incidents_lmsbw.datex2.xml';
const CACHE = { cacheTtlByStatus: { '200-299': 300, '300-599': 0 }, cacheEverything: true };
export const ARTEN = { AbnormalTraffic: 'Stau oder stockender Verkehr', MaintenanceWorks: 'Baustelle', RoadOrCarriagewayOrLaneManagement: 'Sperrung oder Fahrstreifen gesperrt', GeneralNetworkManagement: 'Verkehrslenkung',
  ReroutingManagement: 'Umleitung', PublicEvent: 'Veranstaltung', InfrastructureDamageObstruction: 'Schaden an der Straße', NonManagedCause: 'Störung', VehicleObstruction: 'Fahrzeug auf der Fahrbahn',
  EnvironmentalObstruction: 'Hindernis (Witterung oder Umwelt)', Accident: 'Unfall', PoorEnvironmentConditions: 'Witterung', AnimalPresenceObstruction: 'Tiere auf der Fahrbahn', GeneralObstruction: 'Hindernis', ConstructionWorks: 'Baustelle' };
const ent = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const eins = (s, tag) => { const m = s.match(new RegExp(`<${tag}>([^<]*)</${tag}>`)); return m ? ent(m[1]).trim() : null; };

/** Meldungen aus DATEX II (situationRecord), aufgehobene (suspended) bleiben weg. */
export function meldungenAusDatex(xml) {
  const aus = [];
  for (const m of xml.matchAll(/<situationRecord [^>]*xsi:type="([^"]+)"[^>]*>([\s\S]*?)<\/situationRecord>/g)) {
    const [, typ, s] = m;
    if (eins(s, 'validityStatus') === 'suspended') continue;
    const texte = {};
    for (const c of s.matchAll(/<generalPublicComment>[\s\S]*?<value[^>]*>([^<]*)<\/value>[\s\S]*?<commentType>(\w+)<\/commentType>[\s\S]*?<\/generalPublicComment>/g)) texte[c[2]] = ent(c[1]).trim();
    const pkt = [...s.matchAll(/<latitude>([\d.]+)<\/latitude><longitude>([\d.]+)<\/longitude>/g)].map((p) => [Number(p[2]), Number(p[1])]);
    if (!pkt.length) continue;
    const text = texte.description || texte.locationDescriptor || null;
    aus.push({ art: ARTEN[typ] || typ, typ, ueberschrift: text ? text.split('\n')[0] : null, text, ort: texte.locationDescriptor || null,
      von: eins(s, 'overallStartTime'), bis: eins(s, 'overallEndTime'), beide_richtungen: eins(s, 'bothDirections') === 'true', punkte: pkt });
  }
  return aus;
}

export async function meldungenAm(lon, lat, umkreis_km = 10, holen = fetch) {
  const r = await holen(URL_DATEX, { cf: CACHE, headers: { 'user-agent': 'opendata-client' } });
  if (!r.ok) throw new Error('DATEX ' + r.status);
  const alle = meldungenAusDatex(await r.text()), { kx, ky } = massstab(lat);
  const naechst = (p) => Math.min(...p.map(([x, y]) => Math.hypot((x - lon) * kx, (y - lat) * ky)));
  const je = new Map();
  for (const x of alle.map((x) => ({ ...x, entfernung_km: Math.round(naechst(x.punkte) / 100) / 10 })).filter((x) => x.entfernung_km <= umkreis_km).sort((a, b) => a.entfernung_km - b.entfernung_km)) {
    const k = x.text || x.ort || x.punkte.join(); if (je.has(k)) { const y = je.get(k); if (!y.arten.includes(x.art)) y.arten.push(x.art); continue; }
    const { punkte, typ, art, ...rest } = x; je.set(k, { art, arten: [art], ...rest, lat: punkte[0][1], lon: punkte[0][0] });
  }
  const liste = [...je.values()];
  return { anfrage: { lat, lon, umkreis_km }, abgedeckt: lon > 7.4 && lon < 10.6 && lat > 47.5 && lat < 49.8, anzahl: liste.length, gesamt_im_land: alle.length, meldungen: liste.slice(0, 20),
    hinweis: 'Aktuelle Verkehrsmeldungen der Landesmeldestelle Baden-Württemberg (Staus, Unfälle, Sperrungen, Baustellen) aus MobiData BW. Die Entfernung ist die Luftlinie zum nächsten Punkt der Meldung (Anfang, Ende oder Anzeigepunkt). Nur Baden-Württemberg; aufgehobene Meldungen fehlen.',
    quelle: 'Landesmeldestelle Baden-Württemberg über MobiData BW, Verkehrsmeldungen (DATEX II)', quelle_url: 'https://www.mobidata-bw.de/dataset/meldung', lizenz: 'dl-de/by-2-0', abgerufen: new Date().toISOString() };
}
