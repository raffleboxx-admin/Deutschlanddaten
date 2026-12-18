// GET /api/v1/wms                                   ->  Verzeichnis der Kartenbilder der Länder (Themen, Dienste, Kachel-Vorlage, Quelle, Lizenz)
// GET /api/v1/wms?dienst=nw_uesg&z=14&x=8510&y=5469  ->  Kachel (PNG) aus dem Kartendienst des Landes (lib/wmskarte.js)
// GET /api/v1/wms?dienst=nw_hist&jahr=1960&z=17&x=…&y=…  ->  Kachel eines Jahrgangs (Dienste mit Jahrgängen, z. B. frühere Luftbilder NRW)
// GET /api/v1/wms?dienst=nw_uesg&legende=0           ->  Legende der ersten Ebene (Bild) bzw. Legende des ArcGIS-Dienstes (JSON)
import { json } from '../../../lib/core.js';
import { DIENST, kachel, verzeichnis, legende, leereKachel, mitJahr } from '../../../lib/wmskarte.js';

const ganz = (v) => (/^\d{1,7}$/.test(v || '') ? Number(v) : null);

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), p = url.searchParams, id = p.get('dienst');
  if (!id) return json(verzeichnis(), 200, 3600);
  const d0 = DIENST[id];
  if (!d0) return json({ error: 'Parameter dienst: unbekannt. Die Liste steht unter /api/v1/wms.' }, 400, 0);
  const d = mitJahr(d0, p.get('jahr'));
  if (!d) return json({ error: 'Parameter jahr: für diesen Dienst gibt es die Jahrgänge ' + d0.jahre.join(', ') + '.' }, 400, 0);
  if (p.has('legende')) {
    const i = ganz(p.get('legende'));
    try {
      const l = i == null ? null : await legende(d, i);
      if (!l) return json({ error: 'Parameter legende: Nummer der Ebene ab 0.' }, 400, 0);
      if (l.bild) return new Response(l.bild, { headers: { 'content-type': l.typ, 'cache-control': 'public, max-age=86400' } });
      return json({ dienst: d.id, name: d.name, eintraege: l.eintraege, quelle: d.quelle, lizenz: d.lizenz }, 200, 86400);
    } catch (e) { return json({ error: 'Die Legende ist beim Dienst des Landes gerade nicht abrufbar.' }, 502, 60); }
  }
  const z = ganz(p.get('z')), x = ganz(p.get('x')), y = ganz(p.get('y'));
  if (z == null || x == null || y == null || x >= 2 ** z || y >= 2 ** z) return json({ error: 'Parameter z, x, y: Kachel nach dem Schema der Webkarten (z/x/y).' }, 400, 0);
  if (z < d.minzoom || z > d.maxzoom) return leereKachel('Zoomstufe außerhalb ' + d.minzoom + ' bis ' + d.maxzoom);
  return kachel(d, z, x, y);
}
