// GET /api/v1/quellen  ->  alle Datenquellen mit Herausgeber, Lizenz, Stand, Verarbeitung und Grenzen (dieselben Angaben wie quellen.html)
import { json, asset } from '../../../lib/core.js';
export async function onRequestGet(ctx) {
  try { return json(await asset(ctx, '/data/quellen.json'), 200, 3600); }
  catch (e) { return json({ error: 'Das Quellenverzeichnis ist gerade nicht verfügbar.' }, 502, 60); }
}
