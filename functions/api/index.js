// GET /api  ->  Übersicht aller Schnittstellen mit Beispieladresse, Regeln und Rohdateien
import { json } from '../../lib/core.js';
import { uebersicht } from '../../lib/openapi.js';
export const onRequestGet = (ctx) => json(uebersicht(new URL(ctx.request.url).origin), 200, 3600);
