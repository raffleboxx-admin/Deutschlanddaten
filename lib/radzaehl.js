// Fahrradzählstellen in Baden-Württemberg (Eco-Counter über MobiData BW, dl-de/by-2-0), aufbereitet von tools/radzaehl/build.py.
import { asset } from './core.js';
import { massstab } from './dateien.js';

export async function radzaehlungAm(ctx, lon, lat, umkreis_km = 10) {
  const d = await asset(ctx, '/data/radzaehl.json'), { kx, ky } = massstab(lat);
  const liste = d.stellen.map((s) => ({ ...s, entfernung_km: Math.round(Math.hypot((s.lon - lon) * kx, (s.lat - lat) * ky) / 100) / 10 }))
    .filter((s) => s.entfernung_km <= umkreis_km).sort((a, b) => a.entfernung_km - b.entfernung_km).slice(0, 10);
  return { anfrage: { lat, lon, umkreis_km }, abgedeckt: lon > 7.4 && lon < 10.6 && lat > 47.5 && lat < 49.8, zeitraum: d.zeitraum, anzahl: liste.length, zaehlstellen: liste,
    hinweis: 'Automatische Zählstellen der Kommunen und Landkreise in Baden-Württemberg. Mittelwerte über alle vollständig gezählten Tage der letzten zwölf Monate, beide Richtungen zusammen. Manche Stellen zählen Rad- und Fußverkehr zusammen (siehe Name). Die Zahl gilt für den Querschnitt an der Zählstelle, nicht für die Straße am angefragten Punkt.',
    quelle: d.quelle, quelle_url: 'https://www.mobidata-bw.de/dataset/eco-counter-fahrradzahler', lizenz: d.lizenz, stand: d.stand };
}
