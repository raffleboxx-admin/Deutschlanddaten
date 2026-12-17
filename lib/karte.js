// Flächen und Punkte für den Kartenausschnitt (v1/karte): dieselben Daten, die die Punktabfragen nutzen, als GeoJSON für ein Rechteck.
// Register EBENEN: je Ebene Herkunft (Blockordner oder Datei), Umwandlung in Features, größte erlaubte Ausschnittsgröße.
import { datei } from './dateien.js';

const GRENZE = 6000; // höchstens so viele Features je Antwort
const r6 = (v) => Math.round(v * 1e5) / 1e5;

// Ringe in Millionstel Grad relativ zur Blockecke -> absolute Koordinaten
const ringe = (fl, bx, by) => fl.map((poly) => poly.map((ring) => { const aus = []; for (let i = 0; i + 1 < ring.length; i += 2) aus.push([r6(bx + ring[i] / 1e6), r6(by + ring[i + 1] / 1e6)]); return aus; }));
const flaeche = (fl, bx, by) => ({ type: 'MultiPolygon', coordinates: ringe(fl, bx, by) });
const punkt = (lon, lat) => ({ type: 'Point', coordinates: [r6(lon), r6(lat)] });

async function bloeckeImRechteck(ctx, ordner, w, s, o, n) {
  const mr = await datei(ctx, ordner.replace(/b\/$/, 'meta.json')); if (!mr.ok) throw new Error('Daten fehlen: ' + ordner);
  const m = await mr.json(), da = new Set(m.bloecke || m.kacheln), k = m.kante_grad, aus = [], b = (v, v0) => Math.floor((v - v0) / k);
  for (let ix = b(w, m.x0); ix <= b(o, m.x0); ix++) for (let iy = b(s, m.y0); iy <= b(n, m.y0); iy++) {
    const id = ix + '_' + iy; if (!da.has(id)) continue;
    const r = await datei(ctx, ordner + id + '.json'); if (!r.ok) continue;
    aus.push({ bx: m.x0 + ix * k, by: m.y0 + iy * k, daten: await r.json() });
  }
  return { m, bloecke: aus };
}

// Blockdaten mit Flächen: liest die Blöcke, wandelt jeden Eintrag; gleiche Einträge aus mehreren Blöcken (nicht zugeschnitten) nur einmal
async function ausBloecken(ctx, ordner, box, wandle) {
  const { m, bloecke } = await bloeckeImRechteck(ctx, ordner, ...box), aus = [], gesehen = new Set();
  for (const { bx, by, daten } of bloecke) for (const e of daten) { const f = wandle(e, bx, by, m); if (!f) continue; const k = JSON.stringify(f.properties) + JSON.stringify(f.geometry.coordinates[0][0][0]); if (gesehen.has(k)) continue; gesehen.add(k); aus.push(f); }
  return { m, features: aus };
}
const imRechteck = (lon, lat, [w, s, o, n]) => lon >= w && lon <= o && lat >= s && lat <= n;

export const EBENEN = {
  windgebiete: { name: 'Windenergiegebiete (Regional- und Bauleitplanung)', max_grad: 2.5, quelle: 'Umweltbundesamt: Ausgewiesene Windenergieflächen der Regional- und Kommunalplanung 2025, nach den Meldungen der Länder', lizenz: 'CC0 1.0',
    hinweis: 'Gebiete, die die Länder dem Bund nach § 98 EEG gemeldet haben; nicht metergenau, ohne Anspruch auf Vollständigkeit.',
    lade: (ctx, box) => ausBloecken(ctx, '/data/windgebiete/b/', box, (e, bx, by) => ({ type: 'Feature', geometry: flaeche(e[9], bx, by), properties: { ebene: e[0] === 'R' ? 'Regionalplanung' : 'Bauleitplanung', plan: e[2], region: e[3], gemeinde: e[4], kategorie: e[5], in_kraft: e[6] } })) },
  regionalplan: { name: 'Festlegungen der Regionalpläne (Nordrhein-Westfalen: Windenergiebereiche; Thüringen: alle Flächen)', max_grad: 1.2, quelle: 'LANUK NRW: Windenergiebereiche der Regionalplanung (dl-de/zero-2-0); © GDI-Th: Regionalpläne Thüringen (CC BY 4.0)', lizenz: 'dl-de/zero-2-0 bzw. CC BY 4.0',
    hinweis: 'Nur die Länder, deren Regionalpläne als Datei vorliegen. Bayern, Baden-Württemberg, Sachsen und Saarland zeigt die Ortsauskunft am Punkt. Verbindlich ist allein der Regionalplan.',
    lade: async (ctx, box) => {
      const [a, b] = await Promise.all([
        ausBloecken(ctx, '/data/regionalplan_nw/b/', box, (e, bx, by) => ({ type: 'Feature', geometry: flaeche(e[3], bx, by), properties: { thema: 'Windenergie', festlegung: 'Windenergiebereich', region: e[0], stand: e[1] } })).catch(() => ({ features: [] })),
        ausBloecken(ctx, '/data/regionalplan_th/b/', box, (e, bx, by, m) => ({ type: 'Feature', geometry: flaeche(e[5], bx, by), properties: { thema: e[1], festlegung: e[2], nummer: e[3], bezeichnung: e[4], region: (m.plaene || {})[e[0]] || e[0] } })).catch(() => ({ features: [] }))]);
      return { features: [...a.features, ...b.features] };
    } },
  wasserschutz: { name: 'Wasserschutz- und Überschwemmungsgebiete (Meldung der Länder an die BfG, ausgewählte Länder)', max_grad: 1.2, quelle: 'Bundesanstalt für Gewässerkunde (BfG), WasserBLIcK, nach den Meldungen der Länder', lizenz: 'CC BY 4.0',
    hinweis: 'Nur die Länder, für die kein eigener Landesdienst eingebunden ist (Berlin, Brandenburg, Bremen, Baden-Württemberg, Mecklenburg-Vorpommern, Sachsen-Anhalt, Schleswig-Holstein). Maßgeblich ist die Verordnung des Landes.',
    lade: (ctx, box) => ausBloecken(ctx, '/data/wasserschutz_bfg/b/', box, (e, bx, by) => ({ type: 'Feature', geometry: flaeche(e[6], bx, by), properties: { art: { W: 'Wasserschutzgebiet', H: 'Heilquellenschutzgebiet', U: 'Überschwemmungsgebiet' }[e[0]] || e[0], name: e[1], zone: e[2], status: e[3] } })) },
  laden: { name: 'Öffentliche Ladesäulen', max_grad: 1.2, quelle: 'Bundesnetzagentur, Ladesäulenregister', lizenz: 'CC BY 4.0', hinweis: 'Gemeldete öffentlich zugängliche Ladepunkte; Belegung und Preise sind nicht enthalten.',
    lade: async (ctx, box) => { const { m, bloecke } = await bloeckeImRechteck(ctx, '/data/laden/b/', ...box), aus = [];
      for (const { bx, by, daten } of bloecke) for (const e of daten) { const x = bx + e[0] / 1e5, y = by + e[1] / 1e5; if (imRechteck(x, y, box)) aus.push({ type: 'Feature', geometry: punkt(x, y), properties: { ladepunkte: e[2], max_kw: e[3], schnell: e[4] ? 1 : 0, stecker: m.stecker.filter((_, i) => e[5] & (1 << i)).join(', '), seit: e[6], ort: [e[9], e[10]].filter(Boolean).join(', ') } }); }
      return { features: aus }; } },
  krankenhaus: { name: 'Krankenhäuser', max_grad: 30, quelle: 'Statistische Ämter des Bundes und der Länder: Krankenhausverzeichnis; Lage © OpenStreetMap-Mitwirkende bzw. GeoNames', lizenz: 'Verbreitung mit Quellenangabe gestattet; Lage ODbL bzw. CC BY 4.0', hinweis: 'Lage teils nur auf die Postleitzahl genau (Feld lage).',
    lade: async (ctx, box) => { const d = await (await datei(ctx, '/data/krankenhaeuser.json')).json();
      return { features: d.standorte.filter((k) => imRechteck(k.lon, k.lat, box)).map((k) => ({ type: 'Feature', geometry: punkt(k.lon, k.lat), properties: { name: k.name, standort: k.standort, anschrift: k.anschrift, notfallstufe: k.notfallstufe, betten: k.betten, lage: k.lage } })) }; } },
  industrie: { name: 'Industriebetriebe mit gemeldeten Freisetzungen (PRTR)', max_grad: 30, quelle: 'Umweltbundesamt, PRTR (thru.de)', lizenz: 'Nutzungsbedingungen thru.de (Hinweis auf thru.de als Quelle)', hinweis: 'Betriebe, die für das Berichtsjahr eine Freisetzung über dem Schwellenwert gemeldet haben.',
    lade: async (ctx, box) => { const d = await (await datei(ctx, '/data/emissionen.json')).json();
      return { features: d.betriebe.filter((b) => imRechteck(b.lon, b.lat, box)).map((b) => ({ type: 'Feature', geometry: punkt(b.lon, b.lat), properties: { name: b.name, ort: b.ort, branche: b.branche, freisetzungen: b.f.length, berichtsjahr: d.berichtsjahr } })) }; } },
  lkwparken: { name: 'Lkw-Parkplätze an Autobahnen', max_grad: 30, quelle: 'Lkw-Parken BAB Deutschland (BMV), über die Mobilithek', lizenz: 'GeoNutzV', hinweis: 'Statische Angaben, keine freie Belegung.',
    lade: async (ctx, box) => { const d = await (await datei(ctx, '/data/lkwparken.json')).json();
      return { features: d.plaetze.filter((p) => imRechteck(p.lon, p.lat, box)).map((p) => ({ type: 'Feature', geometry: punkt(p.lon, p.lat), properties: { name: p.name, autobahn: p.autobahn, richtung: p.richtung, lkw: p.lkw_stellplaetze, gebuehrenfrei: p.gebuehrenfrei ? 1 : 0 } })) }; } },
  umspannwerke: { name: 'Umspannwerke ab 110 kV (OpenStreetMap)', max_grad: 30, quelle: '© OpenStreetMap-Mitwirkende', lizenz: 'ODbL 1.0', hinweis: 'In OpenStreetMap erfasste Umspannwerke mit Spannung ab 110 kV, ohne Bahnstrom-, Industrie- und Ortsnetzstationen; nicht vollständig, keine Aussage über freie Kapazität.',
    lade: async (ctx, box) => { const d = await (await datei(ctx, '/data/solarflaeche/umspannwerke.json')).json();
      return { features: d.umspannwerke.filter((u) => imRechteck(u[0], u[1], box)).map((u) => ({ type: 'Feature', geometry: punkt(u[0], u[1]), properties: { name: u[3], kv: u[2] } })) }; } },
  angebote: { name: 'Freie Gewerbeflächen, Baugrundstücke und Leerstand (offene Börsen)', max_grad: 30, quelle: 'Stadt Gelsenkirchen (Gewerbe-Leerstand), Rhein-Kreis Neuss (Gewerbeflächen), gwSaar (Gewerbeflächen Saarland), Gemeinden im Kreis Kleve (Verkaufsgrundstücke)', lizenz: 'dl-de/zero-2-0 bzw. CC BY 4.0',
    hinweis: 'Nur Orte, die ihre Börsen als offene Daten veröffentlichen; Wohnungen und Häuser aus Portalen, Angebote von Bund und Ländern und Zwangsversteigerungen sind nicht enthalten.',
    lade: async (ctx, box) => { const d = await (await datei(ctx, '/data/angebote.json')).json();
      return { features: d.eintraege.filter((e) => imRechteck(e[4], e[5], box)).map((e) => ({ type: 'Feature', geometry: punkt(e[4], e[5]), properties: { art: e[1], titel: e[2], ort: e[3], groesse_m2: e[6], zusatz: e[7], link: e[8], quelle: d.quellen[e[0]].name, lizenz: d.quellen[e[0]].lizenz } })) }; } },
  erdbeben: { name: 'Erdbeben seit 2000 ab Magnitude 2', max_grad: 30, quelle: 'GFZ, GEOFON', lizenz: 'CC BY 4.0', hinweis: 'Weltweiter Katalog; kleine Beben in Deutschland sind unvollständig erfasst. © GFZ (GEOFON)',
    lade: async (ctx, box) => { const d = await (await datei(ctx, '/data/erdbeben.json')).json(), F = d.felder;
      const i = (n) => F.indexOf(n);
      return { features: d.beben.filter((b) => imRechteck(b[i('lon')], b[i('lat')], box)).map((b) => ({ type: 'Feature', geometry: punkt(b[i('lon')], b[i('lat')]), properties: { zeit: b[i('zeit_utc')], magnitude: b[F.findIndex((x) => /^mag/.test(x))], tiefe_km: b[F.findIndex((x) => /^tiefe/.test(x))] } })) }; } },
};

export function rechteck(text) {
  const v = String(text || '').split(',').map(Number);
  if (v.length !== 4 || v.some((x) => !Number.isFinite(x))) return null;
  const [w, s, o, n] = v; if (w >= o || s >= n || w < 5 || o > 16 || s < 47 || n > 55.5) return null;
  return [w, s, o, n];
}

export async function karte(ctx, ebene, box) {
  const E = EBENEN[ebene]; if (!E) throw Object.assign(new Error('unbekannte Ebene'), { status: 400 });
  if (box[2] - box[0] > E.max_grad || box[3] - box[1] > E.max_grad) throw Object.assign(new Error(`Ausschnitt zu groß: höchstens ${E.max_grad} Grad je Seite für diese Ebene.`), { status: 400 });
  const { features } = await E.lade(ctx, box), abgeschnitten = features.length > GRENZE;
  return { type: 'FeatureCollection', ebene, name: E.name, anzahl: Math.min(features.length, GRENZE), abgeschnitten, features: features.slice(0, GRENZE), hinweis: E.hinweis, quelle: E.quelle, lizenz: E.lizenz };
}
