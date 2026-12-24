# Wochenbericht: Auftrag für den Wochenlauf

Eingerichtet am 24. Dezember 2026 (Plan in `docs/analyse/agenten-2026-12.md`). Eine geplante Aufgabe startet den Lauf montags in der Arbeitssitzung des Projekts. Zweck: einmal je Woche zusammenführen, was gemessen wurde, was ausfällt und was der Nutzer entscheiden muss. Maßstab ist `docs/analyse/wert-2026-12.md`: Der Engpass ist die Verbreitung.

## Ablauf

1. Zweig auf `origin/main` bringen. `CLAUDE.md` und diese Datei lesen.
2. Messen, in dieser Reihenfolge:
   - `NODE_USE_ENV_PROXY=1 node tools/betrieb/aufrufe.mjs 14` (Tagessummen der Aufrufe; nur lesend).
   - `NODE_USE_ENV_PROXY=1 node tools/betrieb/nutzung.mjs 7` nur, wenn die Bindung `NUTZUNG` eingeschaltet ist (sonst meldet das Skript 0 Zeilen oder einen Fehler; dann im Bericht vermerken, nicht umgehen).
   - `node tools/pruefung/waechter.mjs` (falls der Bauer es in dieser Nacht nicht schon getan hat).
   - `python3 tools/entdeckung/suche.py --nur-bewerten` (Rangfolge nach der Abdeckungsprüfung vom Montag).
   - `node tools/betrieb/wochenbericht.mjs` schreibt den Abschnitt „Zahlen“ in `docs/analyse/wochenbericht.md`.
3. In jeder zweiten Woche (gerade Kalenderwoche), oder wenn sich die Oberfläche seit dem letzten Lauf geändert hat: `node tools/pruefung/sichtbarkeit.mjs` (zwei Seiten gleichzeitig), Fotos an ein frisches Modell mit `tools/pruefung/richter.md`, Urteil unverändert nach `docs/analyse/sichtbarkeit-richter.md`. Eindeutige Fehler beheben, alles andere als Entscheidung in den Bericht. Den Abschnitt „Entscheidung“ schreibt der Nutzer.
4. Wurden seit dem letzten Bericht Ortsseiten oder die Abdeckung erneuert: `python3 tools/seiten/orte.py`, danach `python3 tools/seiten/indexnow.py` (das Skript meldet sofort, es hat keinen Probelauf).
5. Abschnitt „Einschätzung und Entscheidungen“ in `docs/analyse/wochenbericht.md` schreiben, höchstens 15 Zeilen:
   - Was hat sich bei Aufrufen, Ausfällen und Abdeckung bewegt, und warum (nur belegt).
   - Was ist länger als sieben Tage kaputt, und was wurde dagegen getan.
   - Haben Bauer und Blog in der Woche etwas gebaut, das eine Nutzerfrage beantwortet? Wenn nicht, sagen.
   - Offene Entscheidungen des Nutzers, jede in einem Satz (Liste in Abschnitt 5 von `agenten-2026-12.md`, erledigte dort streichen).
6. `npm test`, Version anheben, zusammenführen, auf der Produktion prüfen. Dem Nutzer kurz auf Deutsch melden: die drei wichtigsten Zahlen, Ausfälle, eine Frage.

## Grenzen

- Nichts bei Cloudflare anlegen oder ändern, keine Geheimnisse, keine Workflows starten.
- Keine Aussage über Besucherzahlen, die die Messung nicht trägt: Ohne die Bindung `NUTZUNG` gibt es nur Obergrenzen.
- Der Bericht ersetzt den der Vorwoche; die alten stehen in der Git-Geschichte.
