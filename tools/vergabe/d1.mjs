// Schreibt aus public/data/vergabe.json eine SQL-Datei für die D1-Datenbank der Vergabe (Bindung VERGABE_DB, lib/vergabedb.js).
//   node tools/vergabe/d1.mjs > vergabe-d1.sql
//   npx wrangler d1 execute <Name der Datenbank> --remote --file vergabe-d1.sql
// Unveränderte Einträge werden nicht neu geschrieben (Vergleich über hash), damit der Import im freien Kontingent bleibt.
// Zuschläge bleiben dauerhaft; offene Ausschreibungen und Vorinformationen stehen je Breitenband in meta (offen:<band>) und gelten nur,
// solange die Quelle sie führt. Kontaktdaten stehen schon in vergabe.json nicht.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { lageVon, vergabeImUmkreis } from '../../lib/vergabe.js';
import { SCHEMA, band, fristEnde, BAND_VON, BAND_BIS } from '../../lib/vergabedb.js';

export function importSql(d, jetzt = new Date(), proAnweisung = 40) {
  const q = (v) => (v == null ? 'NULL' : typeof v === 'number' ? String(v) : "'" + String(v).replace(/\u0000/g, '').replace(/'/g, "''") + "'");
  const zeilen = [], offen = new Map();
  for (let b = BAND_VON; b <= BAND_BIS; b++) offen.set(b, []);
  for (const [typ, liste] of [['a', d.ausschreibungen], ['z', d.zuschlaege], ['v', d.vorinformationen || []]]) {
    for (const x of liste) {
      const l = lageVon(d, x), daten = JSON.stringify({ ...x, _lage: l }), b = l ? band(l.lat) : null;
      zeilen.push([typ, x.id, x.tag, typ === 'a' ? fristEnde(x.frist) : null, b, l ? l.lon : null, l ? l.lat : null, createHash('sha1').update(daten).digest('hex').slice(0, 16), daten]);
      if (typ !== 'z' && b != null && offen.has(b)) offen.get(b).push(typ + ':' + x.id);
    }
  }
  // Bundesweite Zählungen wie in der Datei (die Abfrage liest nur den Umkreis)
  const v = vergabeImUmkreis(d, 10, 51, 10, 0, jetzt), a = v.abdeckung;
  const statistik = { offen_bundesweit: a.offen_bundesweit, eu_weit: a.eu_weit, national: a.national, ohne_angabe: a.ohne_angabe, je_land: a.je_land, ohne_kreisangabe: v.bundesweit.ohne_kreisangabe, zuschlaege: d.zuschlaege.length, gerechnet: jetzt.toISOString() };
  const { ausschreibungen, zuschlaege, vorinformationen, orte, kreise, tage, ...kopf } = d;
  const meta = [['kopf', JSON.stringify({ kopf, statistik, tage, historie_ab: tage[0], import: jetzt.toISOString() })], ...[...offen].map(([b, ids]) => ['offen:' + b, ids.join(' ')])];
  // historie_ab: der früheste Tag, der je importiert wurde, bleibt erhalten
  const out = [SCHEMA];
  for (let i = 0; i < zeilen.length; i += proAnweisung)
    out.push('INSERT INTO eintrag (typ, id, tag, frist_ende, band, lon, lat, hash, daten) VALUES\n' + zeilen.slice(i, i + proAnweisung).map((z) => '(' + z.map(q).join(', ') + ')').join(',\n')
      + '\nON CONFLICT (typ, id) DO UPDATE SET tag = excluded.tag, frist_ende = excluded.frist_ende, band = excluded.band, lon = excluded.lon, lat = excluded.lat, hash = excluded.hash, daten = excluded.daten WHERE eintrag.hash <> excluded.hash;');
  // je Zeile eine Anweisung: D1 erlaubt höchstens 100 KB je Anweisung
  for (const m of meta) out.push('INSERT INTO meta (schluessel, wert) VALUES (' + m.map(q).join(', ') + ') ON CONFLICT (schluessel) DO UPDATE SET wert = excluded.wert WHERE meta.wert <> excluded.wert;');
  out.push("UPDATE meta SET wert = json_set(wert, '$.historie_ab', (SELECT min(tag) FROM eintrag WHERE typ = 'z')) WHERE schluessel = 'kopf';");
  return out.join('\n') + '\n';
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const d = JSON.parse(readFileSync(new URL('../../public/data/vergabe.json', import.meta.url), 'utf8'));
  process.stdout.write(importSql(d));
}
