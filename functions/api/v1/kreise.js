// GET /api/v1/kreise?format=csv  ->  alle 400 Kreise mit allen Ebenen in einer Tabelle (für Tabellenkalkulation, Datenjournalismus, eigene Karten)
// Je Ebene der Wert wie in /api/v1/kreis/{ags}; bei Häufigkeiten zusätzlich die Fallzahl (<id>_faelle), damit kleine Fallzahlen erkennbar bleiben.
import { json, asset, profile, formatVon, ausgabe, FORMAT_FEHLER } from '../../../lib/core.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), f = formatVon(url);
  if (!f || f === 'geojson') return json({ error: 'Parameter format: json oder csv. Die Kreisgrenzen stehen unter /data/kreise_geo.json.' }, 400, 0);
  try {
    const [meta, kreise] = await Promise.all([asset(ctx, '/data/ebenen.json'), asset(ctx, '/data/kreise.json')]);
    const spalten = {}, zeilen = kreise.map((k) => {
      const p = profile(meta, kreise, k.ags), z = { ags: p.ags, name: p.name, typ: p.typ, land: p.land, einwohner: p.einwohner };
      for (const m of p.module) {
        z[m.module] = m.value ?? null; if (m.faelle != null) z[m.module + '_faelle'] = m.faelle;
        if (!spalten[m.module] && m.status === 'ok') spalten[m.module] = { name: m.name, gruppe: m.gruppe, einheit: m.unit, jahr: m.as_of, lizenz: m.license };
      }
      return z;
    });
    const hinweis = meta.hinweis + ` Bei weniger als ${meta.min_faelle || 20} Fällen (Spalte _faelle) trägt die Häufigkeit keinen Vergleich. Keine Rangliste: Unterschiede zwischen Kreisen haben viele Ursachen, etwa Pendler, Tourismus und Anzeigeverhalten.`;
    return ausgabe(f, { anzahl: zeilen.length, spalten, hinweis, quelle: meta.quelle, lizenz: meta.lizenz, stand: meta.stand, kreise: zeilen }, zeilen, { quelle: meta.quelle, lizenz: meta.lizenz, stand: meta.stand, hinweis }, 86400, 'kreise');
  } catch (e) { return json({ error: 'Die Kreisdaten sind gerade nicht verfügbar.' }, 502, 60); }
}
