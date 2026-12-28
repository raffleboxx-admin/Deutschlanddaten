<!-- Abschnitt „Zahlen“ erzeugt von tools/betrieb/wochenbericht.mjs am 2026-12-28 -->
# Wochenbericht 28.12.2026

## Zahlen

- **Aufrufe:** 19.12.2026 mit 167, 26.12.2026 mit 189, 23.12.2026 mit 329 Aufrufen. Das ist die Obergrenze dessen, was ohne eigene Prüfläufe und Tests ankommt; an den anderen Tagen wurde gebaut oder geprüft. (`aufrufe.md`).
- **Wächter** (Stand 28.12.2026): 24 Ausfälle in 145 Stichproben; keiner länger als sieben Tage.
- **Abdeckung** (28.12.2026 gegen 21.12.2026): 1455 von 2112 „ja“ (vorher 1454); schlechter 2, besser 0.
  - Schlechter: SH Kiel: Flächennutzungsplan (leer → fehlt); SH Heide: Flächennutzungsplan (leer → fehlt)
- **Warteschlange** (Sucher vom 22.12.2026): 1768 offen, 15 eingebaut, 20 zurückgestellt; in den letzten sieben Tagen bearbeitet: 29 (13 eingebaut).
- **Versionen** seit 21.12.2026: 27 (1.182.0 bis 1.197.5), davon Blog: 5.

## Einschätzung und Entscheidungen

Erster Wochenlauf, 28. Dezember 2026. **[M]** gemessen, **[E]** Einschätzung.

1. **Die Ortsauskunft hing 39 Sekunden, für jeden Ort.** [M] `live/baustellen` wartete ohne Zeitgrenze auf jede Quelle; Hamburg antwortete nicht. Gefunden durch die Sichtbarkeitsprüfung (neun Fragen ohne Antwort), behoben in 1.197.4 und 1.197.5: Zeitgrenze sechs Sekunden, ein Ausfall wird zehn Minuten gemerkt. Danach `v1/ort` für einen neuen Ort 2,8 s. Seit wann der Fehler wirkte, ist nicht gemessen; am 24.12. brauchte `v1/ort` für München schon rund 40 s.
2. **Die Ausfälle seit 24.12. sind sehr wahrscheinlich Sperren gegen das Ausland.** [M] Wächter: 24 Ausfälle, Messort USA; auch `www.hamburg.de` war von dort nicht erreichbar. [E] Für Besucher aus Deutschland kann alles funktionieren. Die Abdeckungsprüfung vom 28.12. hat 92 Einträge vom letzten Stand übernommen statt Fehler zu schreiben (Hamburg 30, NRW 20, Bremen 14, Niedersachsen 11).
3. **Zum ersten Mal kommt Verkehr von außen, und es ist ein Automat.** [M] Seit 27.12., 18 Uhr UTC, gleichmäßig rund 1.420 Aufrufe je Stunde, 8.915 am 27.12. ohne eigenen Lauf. [E] Vermutlich eine Suchmaschine, die nach der IndexNow-Meldung vom 24.12. die Ortsseiten abruft. Wer es ist, zeigt nur die Bindung `NUTZUNG`.
4. **Sichtbarkeit nach der Korrektur:** [M] Median 2,5 s (21.12.: 2,4 s), 32 nicht erfüllte Prüfpunkte (21.12.: 17), eine Frage ohne Antwort. Je 14-mal: Antwort später als 3 s, und auf dem iPhone weniger als ein Viertel Karte. Die Richterin (60 Fotos) nennt zehn Befunde; zwei eindeutige Fehler sind in 1.197.6 behoben (Wohnbau-Antwort behauptete „kein Bebauungsplan“, obwohl der Dienst nicht antwortete; falsche Umrandung in der Legende), acht stehen in `sichtbarkeit.md` zur Entscheidung.
5. **Bauer und Blog:** [M] Drei Bauer-Läufe, einer mit Einbau (Wasserwirtschaftsamt Bayern), zwei mit Ursachensuche und Pflege. Ein Ratgeber („Was sagt ein Hebesatz?“). Beides beantwortet eine Nutzerfrage.
6. **Weitere Abrufe ohne Zeitgrenze** stehen in `functions/api/v1/standort.js`, `live/strom.js`, `live/pegel.js`, `live/hochwasser.js`, `live/radar.js`, `v1/wetterrueckblick.js` (Bundesdienste und Bright Sky). Nicht geändert; Kandidat für den nächsten Bauer-Lauf.

**Offene Entscheidungen des Nutzers:**
- Bindung `NUTZUNG` einschalten: Jetzt gäbe es zum ersten Mal etwas zu sehen (Punkt 3).
- Von einem Anschluss in Deutschland prüfen, ob Hamburg, Bremen und NRW auf der Seite antworten (Punkt 2).
- Search Console: Wie viele Ortsseiten sind indexiert?
