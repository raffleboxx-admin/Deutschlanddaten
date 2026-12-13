# Speicher und Datenbank: Lohnt R2, D1 oder eine Graphdatenbank?

Stand 13. Dezember 2026, auf Frage des Nutzers. Die Umstellung der Vergabe auf D1 ist seit demselben Tag im Code vorbereitet (`lib/vergabedb.js`, `tools/vergabe/d1.mjs`); eingerichtet ist noch nichts, Anleitung in `docs/betrieb.md`.

## Heutiger Aufbau

- Alle Daten liegen als statische Dateien in `public/` und werden mit Pages ausgeliefert: 559 MB, 3.706 Dateien (Grenze bei Free 20.000, je Datei 25 MiB).
- Die Functions lesen über `datei(ctx, pfad)` aus diesen Dateien oder aus Paketen (`BUENDEL`, `lib/dateien.js`).
- Einzige Datenbank ist Workers KV für die Wünsche (Bindung `WUENSCHE`).
- Die Aktualisierung läuft über GitHub Actions: Daten neu bauen, ins Repo schreiben, Push, neuer Deploy. Das Git-Repo ist 523 MB groß.

Für fast alle Daten passt das gut. Sie werden einmal gebaut, nur gelesen, und jede Anfrage braucht einen Block, einen Kreis oder einen Punkt. Statische Dateien sind dafür schnell, kostenlos, versioniert und ohne Betrieb.

## Wo es klemmt (gemessen)

1. **Vergabe:** `public/data/vergabe.json` hat 9,9 MB.
   - `v1/vergabe` und die beiden Feeds lesen und parsen bei jeder Anfrage die ganze Datei. Das allein kostet lokal rund 23 ms Rechenzeit.
   - Workers Free erlaubt 10 ms CPU je Anfrage, Paid bis 30 s. Der Abruf funktioniert heute; welcher Tarif gilt, ist aus der Sitzung nicht sichtbar.
   - Bei Free lebt die Schnittstelle von der Toleranz der Plattform, und die Datei wächst mit jeder weiteren Quelle (seit heute vergabe.NRW).
2. **Git-Verlauf:** `vergabe.json` wird zweimal täglich neu geschrieben, gepackt rund 2,4 MB je Stand.
   - Ohne Deltas sind das bis zu rund 1,7 GB im Jahr.
   - GitHub empfiehlt Repos deutlich unter 5 GB. Das Repo ist ein Datenarchiv geworden, ohne dass jemand die alten Stände abfragen kann.
3. **Zeitfenster:** Die Vergabe hält nur 60 Veröffentlichungstage. Mehr passt nicht sinnvoll in eine Datei, die jede Anfrage parst.
   - Fragen wie „Wer hat in den letzten zwei Jahren bei diesem Auftraggeber Tiefbau gewonnen?“ oder „Wie viele Ausschreibungen gab es hier im Vorjahr?“ lassen sich deshalb nicht beantworten.
   - Für Bauunternehmen wären das die wertvollsten Fragen.

## Bewertung der Möglichkeiten

| Möglichkeit | Nutzen hier | Urteil |
|---|---|---|
| **D1** (SQLite bei Cloudflare) | Vergabe als Tabellen: Ausschreibung, Zuschlag, Auftraggeber, Auftragnehmer. Abfrage nach Postleitzahl, Frist, Gewerk und Stichwort (FTS5 wird unterstützt). Liest nur die passenden Zeilen statt 10 MB. Historie über Jahre. | **Lohnt sich, für die Vergabe.** Free: 5 GB, 500 MB je Datenbank, 5 Mio. gelesene Zeilen am Tag, 100.000 geschriebene Zeilen am Tag. Ein Tagesimport (einige tausend Zeilen) passt. |
| **R2** (Objektspeicher) | Tagesstände und große Rohdateien außerhalb von Git. Archiv der Vergabe, INKAR-Pakete, künftige Gitter. Kein Ausgangsverkehr, 10 GB frei. | **Lohnt sich, als Archiv** und für Dateien, die die 25-MiB- oder Dateizahl-Grenze reißen würden. Schnelle Lesezugriffe bleiben besser bei Pages. |
| **KV** | Schlüssel-Wert, weltweit gecacht | Für die Wünsche passend, sonst kein Bedarf. |
| **Graphdatenbank** (Neo4j, Memgraph und Ähnliche) | Beziehungen: Auftraggeber ↔ Auftragnehmer, Gemeinde → Kreis → Land, Quelle → Schnittstelle | **Lohnt sich nicht.** Gründe unten. |

### Warum keine Graphdatenbank

- **Die Beziehungen sind flach.**
  - Gemeinde → Kreis → Land ist ein Baum; die Schlüssel (AGS) tragen ihn schon im Präfix.
  - Der einzige echte Graph ist das Netz aus Auftraggebern und Auftragnehmern. In 60 Tagen hat es 7.045 Zuschläge, 4.066 Firmen und 2.209 Auftraggeber.
  - Die sinnvollen Fragen gehen über einen oder zwei Schritte: „Wer gewinnt hier?“, „Wer bietet bei denselben Auftraggebern?“ Dafür reicht SQL mit Join oder rekursivem CTE in D1, auch bei zehnfacher Menge.
- **Cloudflare bietet keine Graphdatenbank.**
  - Eine externe wäre ein zweiter Anbieter mit eigenem Betrieb, eigenen Kosten und eigenem Ausfallrisiko.
  - Das widerspricht „alles auf Cloudflare“, und für ein kostenfreies Projekt lohnt das nicht.
- **Netzanalysen über Firmen sind heikel.**
  - Unter den Auftragnehmern sind Einzelunternehmer, deren Firma ein Personenname ist.
  - Ein durchsuchbares Firmennetz mit Historie rückt an die Grenze, die `bedarf.md` zieht: keine Profile über Personen.
  - Wenn überhaupt, dann nur Zählungen je Auftraggeber und Gewerk, keine Netzansicht je Firma.
- **Routing (Anfahrt, Bahn) ist ein Graphproblem, aber ein Rechenproblem.**
  - Das gehört in einen Routing-Dienst oder vorberechnete Daten, nicht in eine Datenbank.

## Empfehlung

1. **Jetzt nichts umbauen außer der Vergabe.** Alle übrigen Datensätze bleiben statisch: Kreise, Gitter, INKAR, Umfeld, Landesdienste.
2. **Vergabe nach D1** (Aufwand: ein Importschritt in `tools/vergabe/build.py` und `lib/vergabe.js` auf SQL).
   - Tabellen mit Index auf Postleitzahl, Frist und Tag.
   - Umkreis über eine Vorauswahl der Postleitzahlen im Rechteck, dann genaue Entfernung im Code.
   - Ob D1 das SQLite-Modul R*Tree kann, ist in der Doku nicht genannt und vor dem Umbau zu prüfen. Die Vorauswahl über Postleitzahlen braucht es nicht.
   - Historie ab Umstellung behalten; die Antwort bleibt gleich, neu sind Zeiträume (`von`, `bis`).
   - Ohne Bindung fällt die Schnittstelle auf die statische Datei zurück, wie `v1/wuensche`.
3. **Tagesstände nach R2 statt in Git.**
   - Der Workflow lädt den Stand hoch; im Repo bleibt nur der aktuelle Stand oder gar keiner.
   - Das bremst das Wachstum des Repos.
   - Braucht einen API-Token für den Workflow (Geheimnis bei GitHub), den der Nutzer anlegt.
4. **Später prüfen:** R2 für große Dateien, wenn Pages-Grenzen drohen (heute 3.706 von 20.000 Dateien, größte Datei 9,9 MB).

## Was der Nutzer einrichten müsste

- D1-Datenbank und R2-Bucket im Cloudflare-Konto anlegen.
- Bindungen im Pages-Projekt setzen (Vorschlag: `VERGABE_DB`, `ARCHIV`).
- Einen API-Token mit Schreibrecht auf D1 und R2 als Geheimnis im GitHub-Repo hinterlegen.

Die Sitzung kann den Code so vorbereiten, dass er ohne Bindungen unverändert weiterläuft.

Quellen der Grenzen: Cloudflare-Doku, abgerufen am 13. Dezember 2026 (D1 Pricing und Limits, R2 Pricing, Pages Limits, Workers Limits).
