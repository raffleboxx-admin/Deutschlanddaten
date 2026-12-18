// Freie Flächen und Leerstand am Punkt aus offenen Börsen (public/data/angebote.json, tools/angebote/build.py) und Verweise auf Angebote,
// die die Seite nicht übernehmen darf (Bund, Zwangsversteigerungen). Recherche zur Rechtslage: docs/recherche/angebote-2026-12.md.
import { kreisAt } from './core.js';
import { datei, kreiseGeo } from './dateien.js';
import { PORTAL as ZVG } from './zwangsversteigerung.js';

export const RADIUS_M = 5000, RADIUS_MAX_M = 30000, ANZAHL = 30;
const ART = { leerstand: 'Leerstand (Laden, Büro, Gewerbe)', gewerbeflaeche: 'Freie Gewerbefläche', baugrundstueck: 'Baugrundstück der Gemeinde' };
export const VERWEISE = [
  { name: 'Immobilienangebote des Bundes (BImA)', url: 'https://immobilienportal.bundesimmobilien.de/', hinweis: 'Kauf und Miete von Grundstücken, Häusern und Wohnungen des Bundes; Suche nach Ort. Keine Übernahme, weil die BImA keine Lizenz für die Inhalte nennt.' },
  { name: 'Zwangsversteigerungen (Portal der Justiz)', url: ZVG, hinweis: 'Termine der Amtsgerichte, auch Versteigerungen auf Antrag eines Insolvenzverwalters. Weiterveröffentlichung nur mit Genehmigung, deshalb nur der Verweis.' },
];

const abstand = (lon1, lat1, lon2, lat2) => { const k = Math.PI / 180, x = (lon2 - lon1) * k * Math.cos(((lat1 + lat2) / 2) * k), y = (lat2 - lat1) * k; return Math.round(Math.sqrt(x * x + y * y) * 6371000); };

/** Einträge im Umkreis, nächste zuerst. */
export function imUmkreis(d, lon, lat, radius) {
  // Gleiche Fläche aus derselben Quelle mehrfach (interkommunale Gebiete stehen je Gemeinde einmal in der Börse): nur einmal zählen, Orte zusammen nennen
  const je = new Map();
  for (const e of d.eintraege) {
    const m = abstand(lon, lat, e[4], e[5]); if (m > radius) continue;
    const k = [e[0], e[1], e[4].toFixed(5), e[5].toFixed(5), e[6]].join('|'), da = je.get(k);
    if (da) { if (e[3] && !String(da[0][3]).split(' / ').includes(e[3])) da[0] = [...da[0].slice(0, 3), da[0][3] + ' / ' + e[3], ...da[0].slice(4)]; } else je.set(k, [e, m]);
  }
  return [...je.values()].sort((a, b) => a[1] - b[1]);
}

export async function angeboteAm(ctx, lon, lat, radius = RADIUS_M) {
  const r = await datei(ctx, '/data/angebote.json'); if (!r.ok) throw new Error('Angebotsdaten fehlen');
  const d = await r.json(), kreis = kreisAt(await kreiseGeo(ctx), lon, lat);
  const treffer = imUmkreis(d, lon, lat, radius), Q = d.quellen;
  const gebiet = Object.entries(Q).filter(([, q]) => kreis && q.kreise.includes(kreis)).map(([k]) => k);
  const eintraege = treffer.slice(0, ANZAHL).map(([e, m]) => ({
    art: e[1], art_text: ART[e[1]] || e[1], titel: e[2], ort: e[3], lat: e[5], lon: e[4], entfernung_m: m, groesse_m2: e[6], zusatz: e[7], link: e[8],
    quelle: Q[e[0]].name, lizenz: Q[e[0]].lizenz, stand: Q[e[0]].abruf,
  }));
  const zaehl = (a) => treffer.filter(([e]) => e[1] === a).length;
  return {
    abgedeckt: gebiet.length > 0, ...(gebiet.length ? {} : { grund: 'Für diesen Ort veröffentlicht keine Stelle eine Flächen- oder Leerstandsbörse als offene Daten.' }), gebiet: gebiet.map((k) => Q[k].gebiet), radius_m: radius,
    anzahl: treffer.length, anzahl_leerstand: zaehl('leerstand'), anzahl_gewerbeflaechen: zaehl('gewerbeflaeche'), anzahl_baugrundstuecke: zaehl('baugrundstueck'), eintraege,
    quellen: Object.values(Q).map((q) => ({ name: q.name, gebiet: q.gebiet, inhalt: q.inhalt, lizenz: q.lizenz, url: q.url, stand: q.abruf, anzahl: q.anzahl })),
    verweise: VERWEISE, hinweis: d.hinweis, quelle: d.quelle, abgerufen: d.abruf,
  };
}
