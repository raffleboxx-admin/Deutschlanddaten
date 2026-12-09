// Stromerzeugungsanlagen und Speicher ab 100 kW (Marktstammdatenregister, Bundesnetzagentur): Abfrage im Umkreis einer Koordinate. Dateiformat siehe tools/energieanlagen/build.py.
export const UMKREIS_STANDARD_KM = 5, UMKREIS_MAX_KM = 25, HOECHSTENS = 40;

export function zeile(m, bx, by, a) {
  return { name: a[2] || null, energietraeger: m.traeger[a[3]], leistung_kw: a[4], status: m.status[a[5]], [a[5] ? 'geplante_inbetriebnahme' : 'inbetriebnahme']: a[6],
    ...(a[7] ? { art: m.solarart[a[7]] } : {}), ...(a[8] ? { nabenhoehe_m: a[8] } : {}), gemeinde: a[9] || null, lon: Math.round((bx + a[0] / 1e5) * 1e5) / 1e5, lat: Math.round((by + a[1] / 1e5) * 1e5) / 1e5 };
}

export async function energieAusAssets(ctx, lon, lat, umkreis = UMKREIS_STANDARD_KM, hoechstens = HOECHSTENS, ags = null) {
  const hole = (p) => ctx.env.ASSETS.fetch(new URL(p, ctx.request.url));
  const mr = await hole('/data/energie/meta.json');
  if (!mr.ok) throw new Error('Energiedaten nicht gefunden');
  const m = await mr.json(), rad = Math.PI / 180, ky = 6371 * rad, kx = ky * Math.cos(lat * rad);
  const dLon = umkreis / kx, dLat = umkreis / ky, vorhanden = new Set(m.kacheln), ziel = new Set();
  for (const x of [lon - dLon, lon + dLon]) for (const y of [lat - dLat, lat + dLat]) ziel.add(Math.floor((x - m.x0) / m.kante_grad) + '_' + Math.floor((y - m.y0) / m.kante_grad));
  const alle = [];
  for (const k of ziel) {
    if (!vorhanden.has(k)) continue;
    const r = await hole('/data/energie/t/' + k + '.json'); if (!r.ok) continue;
    const [ix, iy] = k.split('_').map(Number), bx = m.x0 + ix * m.kante_grad, by = m.y0 + iy * m.kante_grad;
    for (const a of await r.json()) {
      const z = zeile(m, bx, by, a), d = Math.hypot((z.lon - lon) * kx, (z.lat - lat) * ky);
      if (d <= umkreis) alle.push({ ...z, entfernung_km: Math.round(d * 10) / 10 });
    }
  }
  alle.sort((a, b) => a.entfernung_km - b.entfernung_km);
  const je = {};
  for (const a of alle) { const e = je[a.energietraeger] || (je[a.energietraeger] = { in_betrieb: 0, in_planung: 0, kw_in_betrieb: 0, kw_in_planung: 0 }); if (a.status === m.status[1]) { e.in_planung++; e.kw_in_planung += a.leistung_kw; } else { e.in_betrieb++; e.kw_in_betrieb += a.leistung_kw; } }
  const geplant = alle.filter((a) => a.status === m.status[1]), s = ags && m.solar_je_kreis[ags];
  return { gilt_fuer: `Umkreis ${umkreis} km Luftlinie, Einheiten ab ${m.min_kw} kW`, umkreis_km: umkreis, anzahl: alle.length, in_planung: geplant.length, je_energietraeger: je,
    geplant: geplant.slice(0, hoechstens), anlagen: alle.filter((a) => a.status !== m.status[1]).slice(0, hoechstens),
    solar_im_kreis: s ? { gilt_fuer: 'ganzer Kreis', ags, solaranlagen_in_betrieb: s[0], davon_bis_30_kw: s[1], hinweis: m.hinweis_klein } : null,
    hinweis: m.hinweis, quelle: m.quelle, quelle_url: m.quelle_url, stand: m.stand, lizenz: m.lizenz };
}
