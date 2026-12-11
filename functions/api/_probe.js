// Vorübergehende Prüfung, ob Dienste der Stadt Köln von Cloudflare aus antworten. Nur geoportal.stadt-koeln.de; wird vor dem Merge entfernt.
export async function onRequestGet(ctx) {
  const q = new URL(ctx.request.url).searchParams, p = q.get('p') || '', von = Number(q.get('von') || 0);
  try { const a = await fetch('https://geoportal.stadt-koeln.de/' + p.replace(/^\/+/, ''), { headers: { 'user-agent': 'opendata-client' }, signal: AbortSignal.timeout(25000) }); const s = await a.text(); return new Response(`${a.status} ${s.length}\n${s.slice(von, von + 20000)}`); } catch (e) { return new Response('Fehler ' + e.message); }
}
