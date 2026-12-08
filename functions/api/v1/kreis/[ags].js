// GET /api/v1/kreis/02000  ->  alle Ebenen für einen Kreis (fünfstelliger Kreisschlüssel)
import { json, asset, profile } from '../../../../lib/core.js';

export async function onRequestGet(ctx) {
  const ags = String(ctx.params.ags || '');
  if (!/^\d{5}$/.test(ags)) return json({ error: 'Der Kreisschlüssel muss fünf Ziffern haben, zum Beispiel 02000 für Hamburg.' }, 400, 0);
  const [meta, kreise] = await Promise.all([asset(ctx, '/data/ebenen.json'), asset(ctx, '/data/kreise.json')]);
  const p = profile(meta, kreise, ags);
  return p ? json(p, 200, 86400) : json({ error: `Kein Kreis mit dem Schlüssel ${ags}.` }, 404, 3600);
}
