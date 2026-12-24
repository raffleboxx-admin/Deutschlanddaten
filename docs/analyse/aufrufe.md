<!-- erzeugt von tools/betrieb/aufrufe.mjs am 2026-12-24; nicht von Hand ändern -->
# Aufrufe der Schnittstellen je Tag

Stand 2026-12-24, letzte 14 Tage, Produktion. Quelle: Cloudflare Analytics (Summen je Tag, ohne Personenbezug).

| Tag | Aufrufe | Fehler | eigener Prüflauf |
|---|---:|---:|---|
| 11.12.2026 | 1.304 | 0 |  |
| 12.12.2026 | 236 | 0 |  |
| 13.12.2026 | 2.977 | 0 |  |
| 14.12.2026 | 5.334 | 0 |  |
| 15.12.2026 | 6.251 | 0 |  |
| 16.12.2026 | 8.322 | 0 |  |
| 17.12.2026 | 7.625 | 0 |  |
| 18.12.2026 | 7.488 | 0 |  |
| 19.12.2026 | 167 | 0 |  |
| 20.12.2026 | 2.611 | 0 |  |
| 21.12.2026 | 18.781 | 0 | abdeckung, sichtbarkeit |
| 22.12.2026 | 1.667 | 0 |  |
| 23.12.2026 | 329 | 0 |  |
| 24.12.2026 | 1.377 | 0 |  |

Die drei ruhigsten Tage: 19.12.2026 mit 167, 12.12.2026 mit 236, 23.12.2026 mit 329 Aufrufen. Das ist die Obergrenze dessen, was ohne eigene Prüfläufe und Tests ankommt; an den anderen Tagen wurde gebaut oder geprüft.

Lesehilfe: Jede Seite der Website ruft einmal `/api/version` auf, eine Ortsauskunft rund 20 Schnittstellen. In den Zahlen stecken auch Suchmaschinen, der Daten-Workflow, der Wächter (rund 150 Aufrufe je Nacht) und die Tests beim Bauen. Wer wirklich kommt, zeigt erst die Bindung `NUTZUNG` (`tools/betrieb/nutzung.mjs`), die der Nutzer einschaltet.
