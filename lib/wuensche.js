// Wünsche und Fragen der Besucher: Prüfen der Eingabe und Ablage in Workers KV (Bindung WUENSCHE).
// Gespeichert werden Text, optional ein Name und eine E-Mail-Adresse, die Wahl öffentlich oder nicht, und das Datum. Keine IP-Adresse.
// Die E-Mail-Adresse sieht nur die Verwaltung (GET ?alle=1 mit ADMIN_TOKEN); sichtbar() gibt sie nie heraus.
export const GRENZEN = { text_min: 10, text_max: 1000, name_max: 60, email_max: 120, je_tag: 200, antwort_max: 1500 };
const sauber = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

/** Prüft eine Einsendung. Ergebnis { fehler } oder { eintrag }. */
export function pruefe(roh, jetzt = new Date()) {
  if (!roh || typeof roh !== 'object') return { fehler: 'Erwartet wird JSON mit dem Feld text.' };
  if (roh.website) return { fehler: 'Einsendung abgelehnt.' }; // Feld, das Menschen nicht sehen und nur Programme ausfüllen
  const text = sauber(roh.text), name = sauber(roh.name).replace(/\n/g, ' ');
  if (text.length < GRENZEN.text_min) return { fehler: `Der Text ist zu kurz (mindestens ${GRENZEN.text_min} Zeichen).` };
  if (text.length > GRENZEN.text_max) return { fehler: `Der Text ist zu lang (höchstens ${GRENZEN.text_max} Zeichen).` };
  if (name.length > GRENZEN.name_max) return { fehler: `Der Name ist zu lang (höchstens ${GRENZEN.name_max} Zeichen).` };
  const email = sauber(roh.email).replace(/\s/g, '');
  if (email && (email.length > GRENZEN.email_max || !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email))) return { fehler: 'Die E-Mail-Adresse sieht nicht gültig aus. Sie ist freiwillig und darf leer bleiben.' };
  if ((text.match(/https?:\/\//gi) || []).length > 2) return { fehler: 'Bitte höchstens zwei Verweise im Text.' };
  const id = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { eintrag: { id, datum: jetzt.toISOString().slice(0, 10), text, name: name || null, email: email || null, oeffentlich: roh.oeffentlich === true, status: 'neu', antwort: null } };
}
/** Was Besucher sehen: nur freigegebene, öffentliche Einträge. */
export const sichtbar = (e) => ({ id: e.id, datum: e.datum, text: e.text, name: e.name || 'anonym', antwort: e.antwort || null, antwort_datum: e.antwort_datum || null });
const schluessel = (e) => `w:${e.datum}:${e.id}`;

export async function speichere(kv, eintrag) {
  const zk = 'z:' + eintrag.datum, n = Number(await kv.get(zk)) || 0;
  if (n >= GRENZEN.je_tag) return { fehler: 'Heute sind schon sehr viele Einsendungen eingegangen. Bitte morgen noch einmal.' };
  await kv.put(zk, String(n + 1), { expirationTtl: 172800 });
  await kv.put(schluessel(eintrag), JSON.stringify(eintrag));
  return { ok: true };
}
export async function alle(kv) {
  const aus = []; let cursor;
  do { const l = await kv.list({ prefix: 'w:', cursor, limit: 1000 }); for (const k of l.keys) { const v = await kv.get(k.name); if (v) aus.push(JSON.parse(v)); } cursor = l.list_complete ? null : l.cursor; } while (cursor);
  return aus.sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0));
}
/** Verwaltung: Status setzen (frei, abgelehnt, neu), Antwort schreiben oder löschen. */
export async function bearbeite(kv, a, jetzt = new Date()) {
  const liste = await alle(kv), e = liste.find((x) => x.id === a.id);
  if (!e) return { fehler: 'Unbekannte Kennung.', status: 404 };
  if (a.loeschen === true) { await kv.delete(schluessel(e)); return { ok: true, geloescht: e.id }; }
  if (a.status != null) { if (!['neu', 'frei', 'abgelehnt'].includes(a.status)) return { fehler: 'status: neu, frei oder abgelehnt.', status: 400 }; e.status = a.status; }
  if (a.antwort != null) { const t = sauber(a.antwort); if (t.length > GRENZEN.antwort_max) return { fehler: 'Die Antwort ist zu lang.', status: 400 }; e.antwort = t || null; e.antwort_datum = t ? jetzt.toISOString().slice(0, 10) : null; }
  await kv.put(schluessel(e), JSON.stringify(e));
  return { ok: true, eintrag: e };
}
