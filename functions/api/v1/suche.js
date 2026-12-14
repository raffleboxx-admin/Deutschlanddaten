// GET /api/v1/suche?q=Schulen%20in%20Leipzig  ->  versteht eine Suchanfrage: Thema der Ortsauskunft und Ortstext, dazu passende Themen.
// Erst die festen Regeln aus public/app/suche.js (dieselben wie auf der Seite). Finden sie kein Thema und ist bei Cloudflare ein
// Sprachmodell eingebunden (Bindung AI, Workers AI), ordnet das Modell die Frage einem der Themen zu. Gespeichert wird nichts.
import { json } from '../../../lib/core.js';
import { THEMEN, verstehen, themenZu } from '../../../public/app/suche.js';

export const MODELL = '@cf/meta/llama-3.1-8b-instruct';
const kurz = (t) => (t ? { id: t.id, name: t.name, reiter: t.ziel[0] } : null);

async function modell(ai, q) {
  const liste = THEMEN.map((t) => `${t.id}: ${t.name}`).join('\n');
  const r = await ai.run(MODELL, {
    messages: [
      { role: 'system', content: 'Du ordnest Suchanfragen zu einem Ort in Deutschland einem Thema zu. Antworte nur mit JSON der Form {"thema":"<id oder leer>","ort":"<Ort oder Adresse aus der Anfrage oder leer>"}. Erfinde keinen Ort. Themen:\n' + liste },
      { role: 'user', content: q },
    ],
    max_tokens: 60, temperature: 0,
  });
  // Workers AI gibt eine Antwort, die gültiges JSON ist, teils schon als Objekt zurück
  const roh = r && typeof r === 'object' && 'response' in r ? r.response : r;
  let j = roh && typeof roh === 'object' ? roh : null;
  if (!j) { const m = /\{[^{}]*\}/.exec(String(roh ?? '')); if (!m) return null; try { j = JSON.parse(m[0]); } catch (e) { return null; } }
  const t = THEMEN.find((x) => x.id === j.thema);
  const ort = typeof j.ort === 'string' && q.toLowerCase().includes(j.ort.toLowerCase().split(/\s+/)[0] || '\u0000') ? j.ort.trim() : '';
  return t || ort ? { thema: t || null, ort } : null;
}

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), q = (url.searchParams.get('q') || '').trim();
  if (q.length < 2 || q.length > 200) return json({ error: 'Parameter q: Suchtext mit 2 bis 200 Zeichen, zum Beispiel „Schulen in Leipzig“.' }, 400, 0);
  const v = verstehen(q);
  let thema = v.thema, ort = v.ort, durch = thema ? 'regeln' : null, mg = null, mf = null;
  if (!thema && ctx.env && ctx.env.AI && v.woerter >= 2) {
    try { const k = await modell(ctx.env.AI, q); if (k) { thema = k.thema; ort = k.ort || ort; durch = k.thema ? 'sprachmodell' : null; } mg = k && k.thema ? 'zugeordnet' : 'kein Thema erkannt'; } catch (e) { mg = 'nicht erreichbar'; mf = String((e && e.message) || e).slice(0, 160); /* ohne Modell weiter */ }
  }
  return json({
    anfrage: { q }, thema: kurz(thema), ort: ort || null, verstanden_durch: durch,
    vorschlaege: (thema ? [] : themenZu(q)).map(kurz),
    sprachmodell: ctx.env && ctx.env.AI ? { eingerichtet: true, modell: MODELL, ...(mg ? { ergebnis: mg } : {}), ...(mf ? { fehler: mf } : {}) } : { eingerichtet: false },
    themen: THEMEN.map((t) => ({ id: t.id, name: t.name, beispiel: t.beispiel })),
    hinweis: 'Die Suche erkennt das Thema mit festen Regeln; nur wenn diese nichts finden und ein Sprachmodell eingerichtet ist, ordnet das Modell zu. Den Ort sucht die Seite danach beim Dienst Photon. Suchanfragen werden nicht gespeichert.',
  }, 200, 3600);
}
