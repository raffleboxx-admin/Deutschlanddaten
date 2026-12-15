// Ziele für die Wegezeiten (Arbeit, Schule, Bahnhof …): höchstens drei, nur im lokalen Speicher des Browsers (wegeZiele).
// zielFormular(el, neu) zeichnet Eingabe mit Vorschlägen und die Liste der Ziele; neu() wird nach jeder Änderung gerufen.
const KEY = 'wegeZiele', MAXZ = 3;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const zieleLesen = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]').filter((z) => isFinite(z.lat) && isFinite(z.lon)).slice(0, MAXZ); } catch (e) { return []; } };
const schreiben = (L) => { try { localStorage.setItem(KEY, JSON.stringify(L.slice(-MAXZ))); } catch (e) { /* privat */ } };

let phAus = false;
async function suche(q) {
  let j = null;
  if (!phAus) { try { const r = await fetch('https://photon.komoot.io/api/?q=' + encodeURIComponent(q) + '&lang=de&limit=6&bbox=5.8,47.2,15.1,55.1', { signal: AbortSignal.timeout(5000) }); if (r.ok) j = await r.json(); } catch (e) { /* weiter */ } if (!j) phAus = true; }
  if (!j) { try { const r = await fetch('api/v1/adresse?q=' + encodeURIComponent(q)); if (r.ok) j = await r.json(); } catch (e) { return []; } }
  return ((j && j.features) || []).filter((f) => (f.properties.countrycode || 'DE') === 'DE').slice(0, 6).map((f) => { const p = f.properties, [lon, lat] = f.geometry.coordinates, str = p.street ? p.street + (p.housenumber ? ' ' + p.housenumber : '') : '';
    return { lat, lon, a: [p.name, str].filter(Boolean).join(', ') || p.city || q, b: [p.postcode, p.city].filter(Boolean).join(' ') }; });
}

export function zielFormular(el, neu) {
  let res = [], act = 0, tmr = null, sq = 0;
  const liste = () => { const L = zieleLesen();
    return L.length ? '<ul class="zl">' + L.map((z, i) => '<li><span>' + esc(z.name) + '</span><button type="button" data-zweg="' + i + '" aria-label="' + esc(z.name) + ' als Ziel entfernen" title="entfernen">✕</button></li>').join('') + '</ul>' : ''; };
  el.innerHTML = '<div class="zf"><label class="zfl" for="zfq">' + (zieleLesen().length >= MAXZ ? 'Ziel ersetzen (höchstens drei)' : 'Ziel hinzufügen, zum Beispiel Arbeit, Schule oder Bahnhof') + '</label><div class="zfs"><input id="zfq" type="search" autocomplete="off" placeholder="Adresse oder Ort des Ziels" aria-controls="zfh" aria-autocomplete="list"><ul id="zfh" role="listbox"></ul></div><div class="zfli">' + liste() + '</div><p class="zfh">Ziele bleiben nur in diesem Browser.</p></div>';
  const q = el.querySelector('#zfq'), h = el.querySelector('#zfh');
  const mal = () => { h.innerHTML = res.map((r, j) => '<li role="option" data-j="' + j + '" aria-selected="' + (j === act) + '">' + esc(r.a) + '<i>' + esc(r.b) + '</i></li>').join(''); };
  const los = async () => { const t = q.value.trim(), my = ++sq; if (t.length < 3) { res = []; mal(); return; } const r = await suche(t); if (my !== sq) return; res = r; act = 0; mal(); };
  const nehmen = (j) => { const r = res[j]; if (!r) return; const L = zieleLesen();
    if (!L.some((z) => Math.abs(z.lat - r.lat) < 1e-5 && Math.abs(z.lon - r.lon) < 1e-5)) { L.push({ lat: +r.lat.toFixed(5), lon: +r.lon.toFixed(5), name: r.a + (r.b && !r.a.includes(r.b.split(' ').pop()) ? ', ' + r.b.split(' ').pop() : '') }); schreiben(L); }
    q.value = ''; res = []; mal(); el.querySelector('.zfli').innerHTML = liste(); neu(); };
  q.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(los, 280); });
  q.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); act = (act + (e.key === 'ArrowDown' ? 1 : -1) + res.length) % Math.max(1, res.length); mal(); }
    else if (e.key === 'Enter') { e.preventDefault(); clearTimeout(tmr); (res.length ? Promise.resolve() : los()).then(() => nehmen(act)); } else if (e.key === 'Escape') { res = []; mal(); } });
  h.addEventListener('click', (e) => { const li = e.target.closest('[data-j]'); if (li) nehmen(+li.dataset.j); });
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-zweg]'); if (!b) return; const L = zieleLesen(); L.splice(+b.dataset.zweg, 1); schreiben(L); el.querySelector('.zfli').innerHTML = liste(); neu(); });
}
