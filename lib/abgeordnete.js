// Wer vertritt mich im Bundestag? Wahlkreis am Punkt (Grenzen der Bundeswahlleiterin, vereinfacht auf rund 10 m) und die Abgeordneten,
// die dort kandidiert haben und im 21. Bundestag sitzen, mit ihren Stimmen bei den letzten namentlichen Abstimmungen (abgeordnetenwatch.de, CC0).
// Daten: public/data/abgeordnete/ (meta.json, Grenzen je Wahlkreis gebündelt unter wk/), erzeugt mit tools/abgeordnete/build.py.
import { datei, kreiseGeo } from './dateien.js';
import { kreisAt, geduldig, wmsPunkt } from './core.js';

const STIMME = { yes: 'Ja', no: 'Nein', abstain: 'Enthaltung', no_show: 'nicht abgegeben' };
const json_ = async (ctx, p) => { const r = await datei(ctx, p); return r.ok ? r.json() : null; };

// Ring als flache Liste [lon, lat, lon, lat, …]
const imRing = (r, x, y) => { let drin = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) drin = !drin; } return drin; };
/** Liegt der Punkt in einer der Flächen (je Fläche: äußerer Ring, dann Löcher)? */
export const inFlaechen = (flaechen, x, y) => flaechen.some((f) => imRing(f[0], x, y) && !f.slice(1).some((l) => imRing(l, x, y)));

/** Abgeordnete eines Wahlkreises: erst das Direktmandat, dann die übrigen nach Fraktion und Name; Stimmen als Text. */
export function vertreter(meta, nr) {
  const zu = (a) => ({ name: a.name, fraktion: a.fraktion, mandat: a.mandat, landesliste: a.landesliste, link: a.link,
    stimmen: meta.abstimmungen.map((s, i) => ({ abstimmung: s.id, stimme: a.stimmen[i] ? STIMME[a.stimmen[i]] || a.stimmen[i] : 'nicht verzeichnet' })) });
  const L = meta.abgeordnete.filter((a) => a.wahlkreis === nr);
  return { direkt: L.filter((a) => a.mandat === 'Direktmandat').map(zu),
    weitere: L.filter((a) => a.mandat !== 'Direktmandat').sort((a, b) => a.fraktion.localeCompare(b.fraktion, 'de') || a.name.localeCompare(b.name, 'de')).map(zu) };
}

// Länderkürzel zu den Ländernamen der Bundeswahlleiterin
const KUERZEL = { 'Schleswig-Holstein': 'SH', Hamburg: 'HH', Niedersachsen: 'NI', Bremen: 'HB', 'Nordrhein-Westfalen': 'NW', Hessen: 'HE',
  'Rheinland-Pfalz': 'RP', 'Baden-Württemberg': 'BW', Bayern: 'BY', Saarland: 'SL', Berlin: 'BE', Brandenburg: 'BB',
  'Mecklenburg-Vorpommern': 'MV', Sachsen: 'SN', 'Sachsen-Anhalt': 'ST', Thüringen: 'TH' };

/** Landtag am Punkt: Wahlkreis aus den Grenzen der Landeswahlleitung, wo sie offen vorliegen (tools/abgeordnete/landtage.py). */
export async function landtagAm(ctx, land, lon, lat) {
  const k = KUERZEL[land]; const m = k && (await json_(ctx, '/data/abgeordnete/lt/' + k + '.json'));
  if (!m) return { gefunden: false, grund: 'Für den Landtag von ' + land + ' liegen keine Angaben vor.' };
  const fuss = { parlament: m.wahl, quellen: m.quellen, abgerufen: m.abruf,
    abstimmungen: m.abstimmungen.map((s) => ({ id: s.id, titel: s.titel, datum: s.datum, angenommen: s.angenommen, link: s.link })) };
  const anzahl = m.abgeordnete.length;
  if (!m.grenzen) return { gefunden: false, grund: 'Die Grenzen der Landtagswahlkreise von ' + land + ' gibt es nicht unter einer offenen Lizenz; den Wahlkreis kann die Seite deshalb nicht bestimmen. Im Landtag sitzen ' + anzahl + ' Abgeordnete.', abgeordnete_im_landtag: anzahl, ...fuss };
  let nr = null;
  const g = m.grenzen;
  if (g.art === 'kreise') { const kr = kreisAt(await kreiseGeo(ctx), lon, lat); nr = kr && g.zuordnung[kr] != null ? String(g.zuordnung[kr]) : null; }
  else if (g.art === 'wms') {
    const holen = geduldig(fetch), r = await holen(wmsPunkt(g.dienst, g.layer, lon, lat, { format: encodeURIComponent('application/geo+json'), d: 0.001 }), { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } });
    if (!r.ok) throw new Error('Dienst ' + r.status);
    const p = ((await r.json()).features || [])[0];
    nr = p && p.properties && p.properties.Wahlkreisnummer != null ? String(parseInt(p.properties.Wahlkreisnummer, 10)) : null;
  } else {
    const kand = Object.entries(m.wahlkreise).filter(([, w]) => w.rahmen && lon >= w.rahmen[0] && lon <= w.rahmen[2] && lat >= w.rahmen[1] && lat <= w.rahmen[3]);
    for (const [n] of kand) { const f = await json_(ctx, '/data/abgeordnete/lt/' + k + '-' + n + '.json'); if (f && inFlaechen(f, lon, lat)) { nr = n; break; } }
  }
  if (nr && !m.wahlkreise[nr]) nr = null;
  if (!nr) return { gefunden: false, grund: 'Der Punkt liegt in keinem Landtagswahlkreis der Grenzdaten.', abgeordnete_im_landtag: anzahl, ...fuss };
  const v = vertreter(m, +nr);
  return { gefunden: true, wahlkreis: { nummer: +nr, name: m.wahlkreise[nr].name }, direktmandate: v.direkt, weitere_abgeordnete: v.weitere,
    ...(v.direkt.length ? {} : { ohne_direktmandat: 'Für diesen Wahlkreis verzeichnet abgeordnetenwatch.de kein laufendes Direktmandat, etwa nach Ausscheiden oder weil das Land nach Wahlkreislisten wählt (Saarland).' }),
    abgeordnete_im_landtag: anzahl, ...fuss, hinweis: 'Wahlkreise der ' + m.grenzen.wahl + (g.art === 'wms' ? ', abgefragt beim Kartendienst des Landes' : g.art === 'kreise' ? ', aus ganzen Kreisen' : ', Grenzen vereinfacht auf rund 10 m; an Grenzen kann der Nachbarwahlkreis gelten') + '. Zum Wahlkreis gehören, wer ihn direkt gewonnen hat, und alle weiteren Abgeordneten, die dort kandidiert haben.' };
}

export async function abgeordneteAm(ctx, lon, lat) {
  const meta = await json_(ctx, '/data/abgeordnete/meta.json'); if (!meta) throw new Error('Abgeordnetendaten fehlen');
  const fuss = { quellen: meta.quellen, abgerufen: meta.abruf, hinweis: meta.hinweis };
  const kand = Object.entries(meta.wahlkreise).filter(([, w]) => lon >= w.rahmen[0] && lon <= w.rahmen[2] && lat >= w.rahmen[1] && lat <= w.rahmen[3]);
  let nr = null;
  for (const [k] of kand) { const f = await json_(ctx, '/data/abgeordnete/wk/' + k + '.json'); if (f && inFlaechen(f, lon, lat)) { nr = k; break; } }
  if (!nr) return { gefunden: false, grund: 'Der Punkt liegt in keinem Bundestagswahlkreis (außerhalb Deutschlands oder auf dem Meer).', ...fuss };
  const w = meta.wahlkreise[nr], v = vertreter(meta, +nr);
  let landtag; try { landtag = await landtagAm(ctx, w.land, lon, lat); } catch (e) { landtag = { gefunden: false, grund: 'Die Angaben zum Landtag sind gerade nicht verfügbar.' }; }
  return {
    gefunden: true, parlament: meta.wahl, wahlkreis: { nummer: +nr, name: w.name, land: w.land },
    direktmandat: v.direkt[0] || null,
    ...(v.direkt.length ? {} : { ohne_direktmandat: 'Für diesen Wahlkreis ist kein Direktmandat verzeichnet. Seit dem Wahlrecht von 2023 erhält, wer den Wahlkreis gewinnt, den Sitz nur, wenn die Zweitstimmen seiner Partei ihn decken; auch Ausscheiden ohne Nachfolger im Wahlkreis ist möglich.' }),
    weitere_abgeordnete: v.weitere,
    abstimmungen: meta.abstimmungen.map((s) => ({ id: s.id, titel: s.titel, datum: s.datum, angenommen: s.angenommen, link: s.link })),
    ...fuss,
    landtag,
  };
}
