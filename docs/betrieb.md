# Betrieb, Prüfstand und Fahrplan

Ausgelagert aus `CLAUDE.md` am 13. Dezember 2026, Text unverändert. Nach jeder Änderung in diesem Bereich hier fortschreiben.

- `tools/pipeline/`: die Skripte, mit denen Daten und Seite erzeugt wurden. Sie enthalten feste Pfade der
  Chat-Umgebung (`/home/claude/...`) und sind als Vorlage gedacht, nicht als lauffähige Pipeline.
  `index.html` wurde ursprünglich durch Textersetzung in Stufen erzeugt (basis_index.html -> gen_street.py -> gen_cf.py);
  seit der Aufteilung in `public/app/` wird der Quellcode unmittelbar bearbeitet, die Stufen-Skripte sind nur noch Geschichte.

## Stand der Prüfung (8. Dezember 2026, in Claude Code)

Erledigt, Einzelheiten in der README: Straßenkarte, Leitungen (Ebenennamen stimmen), `live/wetter`, `live/pegel`,
Handy-Darstellung (Sonnenregler verdeckte den Zoom-Knopf, behoben), Lizenzen Wetter und Pegel, Kartenbeschriftung auf Deutsch.

Offen:

1. Deploy: Das Pages-Projekt `lagebild` ist mit diesem GitHub-Repo verbunden und baut bei jedem Push
   (Produktion: `main`, Adresse `lagebild-dah.pages.dev`; jeder andere Branch bekommt eine öffentliche
   Vorschau-Adresse). `wrangler pages deploy` geht aus Cloud-Sitzungen nicht, weil der Proxy den Upload blockiert.
2. Adresssuche (Photon) im Browser prüfen; aus der Cloud-Sitzung nicht erreichbar.
3. Open Infrastructure Map: umgestellt auf die aktuellen Kacheln `map/power` und `map/telecoms`. Der Dienst ist das
   Projekt einer Einzelperson ohne zugesagte Verfügbarkeit; dauerhaft wären eigene Kacheln aus OSM.
4. UBA-Luftdaten: v3 wird am 1. Februar 2027 abgeschaltet, die Seite nutzt v4. Die Zeiten sind ganzjährig MEZ
   (geprüft am 13. Dezember 2026: Station DEBE010, NO₂-Stundenwerte am 29. März und 25. Oktober 2026 je genau 24 Stunden,
   am 29. März mit der Stunde ab 02:00, die es in Ortszeit nicht gibt); der Code rechnet richtig durchgehend mit MEZ.

## Datenabgleich (`.github/workflows/daten.yml`)

Seit 13. Dezember 2026 läuft jede Quelle für sich (`continue-on-error`, im wöchentlichen Schritt je Skript): Fällt eine aus, bleibt ihre alte Datei, die übrigen werden geprüft und gespeichert, und der letzte Schritt „Ausfälle melden“ lässt den Lauf trotzdem rot werden. Anlass: Vom 10. bis 12. Dezember 2026 scheiterten fünf Läufe nacheinander an einer Zeitüberschreitung beim Bekanntmachungsservice, und jedes Mal ging auch das schon Erneuerte (Baustellen, Arbeitsstellen) verloren. Das Alter jeder Datei steht in `/api/status`.

Montags prüft der Schritt „Abdeckung je Land prüfen“ (`node tools/pruefung/abdeckung.mjs`) die Produktion: alle Themen aus `THEMEN` (seit 1.162.0 55) an zwei Orten je Land, Ergebnis in `public/data/abdeckung.json` und `docs/analyse/abdeckung-tabelle.md` (Auswertung in `docs/analyse/abdeckung.md`). Der Schritt macht den Lauf nicht rot; ✗ in der Tabelle sind ausgefallene Dienste, „–“ benannte Lücken. Ein neues Thema am Punkt gehört in `THEMEN` im Skript, ein neuer Prüfort in `ORTE`.

## Vergabe in D1 einrichten (vorbereitet am 13. Dezember 2026)

Code und Workflow sind fertig; ohne Einrichtung liest alles weiter aus `public/data/vergabe.json` (Feld `speicher: "datei"`). Die Sitzung darf bei Cloudflare nichts anlegen, deshalb richtet der Nutzer ein:

1. Datenbank anlegen: `npx wrangler d1 create deutschlanddaten-vergabe` (oder im Dashboard unter Storage & Databases, D1). Die ausgegebene `database_id` notieren.
2. In `wrangler.toml` den vorbereiteten Block `[[d1_databases]]` einkommentieren und die `database_id` eintragen (Bindung `VERGABE_DB`). Laut Cloudflare-Doku ist die Datei für Pages maßgeblich; eine Bindung nur im Dashboard reicht dann nicht.
3. API-Token anlegen (Cloudflare, My Profile, API Tokens) mit dem Recht „D1: Edit“ für das Konto.
4. Im GitHub-Repo unter Settings, Secrets and variables, Actions: Geheimnisse `CLOUDFLARE_API_TOKEN` und `CLOUDFLARE_ACCOUNT_ID`, Variable `VERGABE_D1_NAME` = `deutschlanddaten-vergabe`.
5. Ab dem nächsten Lauf von „Daten erneuern“ füllt der Schritt „Öffentliche Bauaufträge in die Datenbank (D1)“ die Datenbank (`tools/vergabe/d1.mjs`, legt Tabellen selbst an). Prüfen: `/api/v1/vergabe?lat=51.51&lon=7.47` meldet `speicher: "d1"`.

Kosten im freien Kontingent (Stand Cloudflare-Doku 13. Dezember 2026: 5 Mio. gelesene, 100.000 geschriebene Zeilen am Tag, 500 MB je Datenbank): Der erste Import schreibt rund 21.000 Zeilen plus Index; danach nur neue und geänderte Einträge (ein unveränderter Import schreibt höchstens drei Zeilen, geprüft in `test/bau.test.mjs`). Eine Abfrage liest nur die Zeilen der Breitenbänder im Umkreis. Wächst die Datenbank über Jahre, alte Ausschreibungen löschen (Zuschläge sind der Wert der Historie).

Danach möglich (nicht gebaut): `vergabe.json` nicht mehr ins Repo schreiben, Tagesstände nach R2 (siehe `docs/recherche/speicher-datenbank.md`), Auswertungen über längere Zeiträume.

## Sprachmodell für die Suche einrichten (vorbereitet am 13. Dezember 2026)

Die Suche (`public/app/suche.js`, Schnittstelle `v1/suche`) erkennt Thema und Ort mit festen Regeln. Fragen, die die Regeln nicht verstehen („Wo kann mein Kind in Kiel lernen?“), kann ein Sprachmodell von Cloudflare (Workers AI, Modell `@cf/mistralai/mistral-small-3.1-24b-instruct`, bei Fehler `@cf/google/gemma-4-26b-a4b-it`; das frühere Llama 3.1 8B ist seit 30. Mai 2026 abgekündigt) einem Thema zuordnen. Die Seite fragt es nur, wenn die Regeln kein Thema finden, Photon für den ganzen Text keinen Ort findet und die Eingabe mindestens drei Wörter hat. Einrichten (vom Nutzer, die Sitzung legt bei Cloudflare nichts an):

1. (Erledigt am 14. Dezember 2026 auf Wunsch des Nutzers.) In `wrangler.toml` den Block `[ai]` mit `binding = "AI"` einkommentieren (bei Pages ist die Datei für Bindungen maßgeblich).
2. Nach dem Deploy prüfen: `/api/v1/suche?q=wo%20kann%20mein%20kind%20lernen%20in%20kiel` meldet `sprachmodell.eingerichtet: true` und `verstanden_durch: "sprachmodell"`.

Kosten: Workers AI rechnet in „Neurons“ ab und hat ein freies Tageskontingent; Höhe und Preise vor dem Einschalten in der Cloudflare-Doku nachsehen (in dieser Sitzung nicht geprüft). Die Anfrage ist kurz (rund 300 Token Eingabe, höchstens 60 Ausgabe). Das Projekt speichert die Suchanfrage nicht; was Cloudflare mit Eingaben an Workers AI macht, steht in deren Bedingungen und ist nicht geprüft. Der Datenschutzhinweis nennt den Weg schon.

## Nutzung zählen einrichten (vorbereitet am 20. Dezember 2026)

Möglichkeit B aus `docs/analyse/wert-2026-12.md`. `functions/_middleware.js` schreibt je Anfrage an eine Function einen Datenpunkt nach Workers Analytics Engine (`lib/nutzung.js`). Ein Datenpunkt enthält nur drei Angaben:
- die Schnittstelle, z. B. `v1/ort` oder `ort/gemeinde`;
- die Herkunftsklasse nach User-Agent: browser, crawler, skript oder pruefung;
- den Status.

Nicht gespeichert werden IP-Adresse, Koordinaten, Suchwörter und Referrer. Ohne Bindung reicht die Middleware nur durch.

Einrichten (Nutzer):
1. In `wrangler.toml` die drei Zeilen `[[analytics_engine_datasets]]`, `binding = "NUTZUNG"` und `dataset = "lagebild_nutzung"` entkommentieren und zusammenführen. Analytics Engine muss im Konto verfügbar sein (Workers-Tarif). Der Datensatz entsteht beim ersten Schreiben.
2. Im Datenschutzhinweis einen Satz ergänzen, sobald dort Angaben stehen: „Wir zählen Abrufe je Schnittstelle ohne IP-Adresse und ohne Ortsangabe.“

Lesen: `NODE_USE_ENV_PROXY=1 node tools/betrieb/nutzung.mjs 7` schreibt `docs/analyse/nutzung.md`. Den Wert in der Spalte Browser über die Zeit beobachten, getrennt nach Ortsseiten (`ort/*`) und Ortsauskunft (`v1/ort`).

## Reihenfolge, die sich anbietet

1. Deployen und die Liste "Nie geprüft" abarbeiten.
2. (Erledigt: Vollständigkeitshinweis an den Unfall-Ebenen, kleine Fallzahlen, geschätzte Kreise.)
3. (Erledigt, 1 km und 100 m; als Dateiblöcke statt Vektorkacheln.) Zensus als 100-m- oder 1-km-Gitter für echte Nachbarschaftswerte (Quelle: zensus2022.de, Gitterdaten;
   oder das Projekt JsLth/z22data). Als Vektorkacheln (PMTiles auf R2) statt als JSON.
4. Daten aus Originalquellen: BKA (PKS-Kreistabellen), unfallatlas.statistikportal.de (Punktdaten mit
   Koordinaten, also adressgenau nutzbar), Transparenzportal Hamburg (LoD2, Baumkataster, hvv GTFS).
5. Fehlende Themen (erledigt: Bodenrichtwerte in acht Ländern, Einkommen je Kreis, Schulen und Ärzte aus OSM, Schienenlärm, Hochwasser, Luft,
   Breitband; seit 13. Dezember 2026 Immobilienrichtwerte NRW (`v1/immobilienrichtwert`) und Straßenlärm in zehn Ländern; offen: Kaufpreise außerhalb NRW (kein offener Dienst gefunden), amtliche Schul- und Arztverzeichnisse). Für Hamburg: Wasser als 3D (Bahnen fahren nach Soll-Fahrplan; Straßenbäume sind als flache Kronen eingebunden; für Körper fehlt die Höhe).
6. Echte Schatten und Dachformen brauchen eine eigene 3D-Ebene (three.js als MapLibre-Custom-Layer);
   ein funktionierender Ansatz mit Sonnenstand und Schattenwurf liegt in `tools/pipeline/hamburg_ausschnitt.py`
   (Datenaufbereitung) und wurde als eigenständige three.js-Seite gebaut.

## Wetterwarnungen ohne Bright Sky (14. Dezember 2026)

Am 14. Dezember 2026 antwortete `api.brightsky.dev/alerts` mit 500 und 502; die Warnungen der Karte fielen damit aus. Seither liest `functions/api/live/warnungen.js` bei einem Fehler von Bright Sky die Datei `Z_CAP_C_EDZW_LATEST_PVW_STATUS_PREMIUMDWD_COMMUNEUNION_DE.zip` von opendata.dwd.de (rund 200 KB, CAP 1.2 je Meldung, Warnzellen der Gemeinden; ZIP-Leser `lib/zip.js`, Aufhebungen mit `msgType` Cancel bleiben weg). Der WFS `maps.dwd.de` (`dwd:Warnungen_Gemeinden`) wurde als Rückfall verworfen: Antworten brauchten 15 bis 60 Sekunden und kamen abgeschnitten an. Seit 1.105.0 haben auch Wetter und Bauwetter einen Rückfall (`lib/dwd.js`): nächste Station aus `public/data/dwd_stationen.json` (`python3 tools/dwd/stationen.py`, MOSMIX-Stationskatalog mit Lage in Grad und Minuten, wöchentlich im Daten-Workflow), Vorhersage aus `MOSMIX_L_LATEST_<id>.kmz`, Beobachtung aus `weather_reports/poi/<id>-BEOB.csv`; bis zu drei Stationen werden versucht. Ohne Rückfall bleiben das Regenradar (`live/radar`) und der Wetterrückblick (`v1/wetterrueckblick`); das Radar des DWD liegt nur als Binärkomposit vor.

## Ausfall des Daten-Workflows (14. bis 17. Dezember 2026)

- „Daten erneuern“ schlug ab dem 14. Dezember bei jedem Lauf im Schritt „Prüfen“ fehl: Der Test des D1-Imports (`test/bau.test.mjs`) braucht `node:sqlite`, der Workflow lief mit Node 20. Deshalb wurde nichts zurückgeschrieben, und Ausschreibungen und Baustellen blieben auf dem Stand vom 13. Dezember. Behoben am 17. Dezember mit `node-version: '22'` in `.github/workflows/daten.yml`.
- Gleichzeitig antwortet der Bekanntmachungsservice den GitHub-Rechnern nicht mehr (Zeitüberschreitung je Tagesexport). Aus der Cloud-Sitzung ist er erreichbar. Deshalb erneuert der tägliche Bauer-Lauf die Vergabe, wenn `/api/status` sie als überfällig meldet (`docs/entdeckung/bauer.md`).
- Die Fußzeile aller Seiten zeigt seit 1.168.0 die ausgelieferte Version aus `/api/version`. Steht dort nicht die erwartete Nummer, ist der Merge noch nicht live.

## Geplante Aufgaben ohne Schreibrecht (13. bis 18. Dezember 2026)

Die geplanten Aufgaben „Bauer“ (täglich 3:17 Uhr, seit 14. Dezember) und „Blog“ (täglich 7:43 Uhr, seit 13. Dezember) starteten jeweils eine neue Sitzung, in der das Repository nicht mit Schreibrecht eingetragen war. Klonen und Lesen gingen, der Push wurde mit 403 abgewiesen. Belegt aus den Laufprotokollen:

- Bauer am 18. Dezember: Lauf von 2:18:31 bis 2:19:34 Uhr (UTC), Warteschlange gelesen (1.654 von 1.793 Einträgen offen), nichts eingebaut, Hinweis auf das fehlende Schreibrecht.
- Blog am 17. Dezember: zwei Beiträge geschrieben („Ein Richter, der nicht lobt“, „Zehn Millisekunden“), `npm test` 6 von 6 bestanden, iPhone-Prüfung ohne Befund, Push mit 403 abgewiesen; der Commit lag nur im Container und ist verloren.

Seit 18. Dezember 2026 (Wunsch des Nutzers: „Mach alles eigenständig weiter“) feuern beide Aufgaben in die Arbeitssitzung des Projekts, die Schreibrecht hat; die alten Aufgaben sind abgeschaltet.

## Zusagen statt Einzeltests (20. Dezember 2026)

Auf Wunsch des Nutzers nach dem Blick auf Anthropics Forschungsprojekt Rattle (eine Programmiersprache mit bewiesenen Verträgen je Funktion; für dieses Projekt ungeeignet: nur x86-64-Linux, ausdrücklich „Research preview“, kein Weg in Browser oder Cloudflare). Übernommen ist die Idee: feste Zusagen, die für alle Schnittstellen zugleich gelten, in `test/zusagen.test.mjs`. Der Test schaltet `fetch` ab, damit fremde Dienste die Prüfung nicht beeinflussen. Beim ersten Lauf gefunden und behoben: Kreisprofile (`v1/kreis/{ags}`) nannten die Lizenz nur als englisches Feld `license`, jetzt auch `lizenz`; `v1/fahrraddiebstahl` nannte außerhalb Berlins keine Quelle.

## Agenten und Wochenlauf (24. Dezember 2026)

Bestand, Bewertung und Plan in `docs/analyse/agenten-2026-12.md`. Geplante Aufgaben in der Arbeitssitzung: Bauer montags, mittwochs und freitags 03:17 (`docs/entdeckung/bauer.md`, beginnt mit dem Wächter), Blog dienstags und freitags 07:43 (`docs/blog-stil.md`), Wochenbericht montags 10:12 (`docs/wochenbericht.md`). Der Wächter läuft außerdem täglich im Daten-Workflow (Lauf am Morgen) und schreibt `waechter.json` und `waechter.md` zurück. Erzeugte Berichte: `docs/analyse/waechter.md`, `aufrufe.md`, `wochenbericht.md`.

## Zeitgrenzen für fremde Dienste (28. Dezember 2026)

`live/baustellen` fragte seine Quellen ohne Zeitgrenze ab; eine einzige, die nicht antwortete (Hamburg), hielt `v1/ort` rund 39 s auf. Seit 1.197.4 sechs Sekunden je Quelle, seit 1.197.5 merkt die Function einen Ausfall zehn Minuten im Cache des Standorts (`caches.default`, Schlüssel `baustellen-ausfall.invalid/<Kürzel>`). Regel: Jeder `fetch` zu einem fremden Dienst braucht `signal: AbortSignal.timeout(...)`. Noch ohne: `functions/api/v1/standort.js` (BGR, BfN), `live/strom.js`, `live/pegel.js`, `live/hochwasser.js`, `live/radar.js`, `v1/wetterrueckblick.js`.
