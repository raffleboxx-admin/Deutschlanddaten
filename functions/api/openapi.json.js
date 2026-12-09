// GET /api/openapi.json  ->  Beschreibung aller Schnittstellen nach OpenAPI 3.1
import { json } from '../../lib/core.js';
import { openapi } from '../../lib/openapi.js';
export const onRequestGet = (ctx) => json(openapi(new URL(ctx.request.url).origin), 200, 3600);
