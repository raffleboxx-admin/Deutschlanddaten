// GET /api/live/hochwasser  ->  Hochwasserlage an den Pegeln der Länder (Länderübergreifendes Hochwasserportal)
import { json } from '../../../lib/core.js';

export const KLASSEN = { 0: 'kein Hochwasser', 1: 'kleines Hochwasser', 2: 'mittleres Hochwasser', 3: 'großes Hochwasser', 4: 'sehr großes Hochwasser' };

export async function onRequestGet() {
  try {
    const res = await fetch('https://api.hochwasserzentralen.de/public/v1/data/stations', { signal: AbortSignal.timeout(15000), cf: { cacheTtl: 300, cacheEverything: true } });
    if (!res.ok) return json({ error: 'Das Hochwasserportal antwortet gerade nicht.', status: res.status }, 502, 60);
    const d = await res.json(), pegel = [];
    for (const f of d.features || []) {
      const p = f.properties || {}, c = f.geometry && f.geometry.coordinates;
      if (!c || !Number.isFinite(c[0]) || !Number.isFinite(c[1]) || !(p.lhpClass in KLASSEN)) continue; // Klasse -1: derzeit keine Daten
      pegel.push({ id: f.id, name: p.name, gewaesser: p.water || null, land: (p.stateId || '').replace('DE-', '') || null, lat: c[1], lon: c[0], klasse: p.lhpClass, klassenname: KLASSEN[p.lhpClass], zeit_ortszeit: p.timestamp || null, link: p.stationLink || null });
    }
    if (!pegel.length) return json({ error: 'Das Hochwasserportal liefert gerade keine Pegel.' }, 502, 60);
    return json({
      quelle: 'Länderübergreifendes Hochwasserportal (LHP), Hochwasserzentralen der Länder', lizenz: 'CC BY 4.0', stand: d.updated || null, abgerufen: new Date().toISOString(),
      klassen: KLASSEN, hinweis: 'Schnittstelle des Portals im Beta-Stand. Die Klassen vergeben die Hochwasserzentralen der Länder; ein Pegel steht für seinen Standort am Gewässer.',
      anzahl: pegel.length, ohne_daten: (d.features || []).length - pegel.length, pegel,
    }, 200, 300);
  } catch (e) {
    return json({ error: 'Das Hochwasserportal ist nicht erreichbar.' }, 502, 30);
  }
}
