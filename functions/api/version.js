// GET /api/version  ->  ausgelieferte Version der Seite und der Schnittstellen, Datum und Text der letzten Änderung (klein, für die Fußzeile aller Seiten)
import { json } from '../../lib/core.js';
import { VERSION, AENDERUNGEN } from '../../lib/openapi.js';

export async function onRequestGet() {
  const a = AENDERUNGEN.find((x) => x.version === VERSION) || AENDERUNGEN[0] || {};
  return json({ version: VERSION, datum: a.datum || null, aenderung: a.text || null }, 200, 60);
}
