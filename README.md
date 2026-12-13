# Deutschland Digital Twin

Eine Karte für alles: Deutschland nach Kreisen (Wohnen, Verkehrsunfälle, Kriminalität), darunter eine
Straßenkarte mit Gebäuden in 3D, Strom- und Datenleitungen, Adresssuche, Sonnenstand und Live-Daten.
Hamburg ist die erste Stadt mit dem amtlichen 3D-Gebäudemodell und dem Bahnnetz.

Läuft vollständig auf Cloudflare Pages: `public/` sind die statischen Dateien, `functions/` die Schnittstelle.

## Veröffentlichen

```bash
npm install
npx wrangler login
npx wrangler pages deploy public --project-name lagebild
```

Der Befehl muss in diesem Ordner laufen, damit `functions/` mit hochgeladen wird.
Lokal testen: `npm run dev` (Seite und Schnittstelle), `npm test` (nur die Schnittstelle, ohne Cloudflare).

## Schnittstelle

API first: Alles, was die Seite zeigt, gibt es als JSON, ohne Schlüssel und mit offenem CORS. Die Dokumentation mit Parametern, Feldern und Beispielen steht auf der Seite `doku.html` (Reiter „API“), maschinenlesbar unter `/api` (Übersicht) und `/api/openapi.json` (OpenAPI 3.1). Das Verzeichnis dazu ist `lib/openapi.js`; eine neue Schnittstelle wird dort eingetragen, `npm test` prüft, dass Verzeichnis, Dateien unter `functions/api` und Antwortfelder übereinstimmen. `/api/v1/bau` bündelt Ausschreibungen, geplante Energieanlagen und Bauwetter in einer Antwort, `/api/v1/quellen` liefert alle Quellen mit Lizenz (erzeugt aus `quellen.html` mit `python3 tools/quellen/build.py`). Unter `/api/v1` werden Felder nur ergänzt; `/api/live` folgt den Quellen. Listen gibt es mit `format=csv` oder `format=geojson`, den Stand der Datendateien unter `/api/status`, einen druckbaren Standortbericht unter `bericht.html?lat=…&lon=…`, die Karte zum Einbetten unter `/?einbetten#o-lat,lon`. Die Vergabedaten enthalten auch Planungsleistungen (`gewerk=planung`) und weisen im Block `abdeckung` aus, wie viele Bekanntmachungen EU-weit und wie viele national sind.

| Aufruf | Antwort |
|---|---|
| `GET /api/v1/punkt?lat=53.55&lon=9.99` | Kreis zur Koordinate und alle 24 Ebenen im einheitlichen Format |
| `GET /api/v1/kreis/02000` | Dasselbe für einen Kreisschlüssel |
| `GET /api/v1/vergabe?lat=&lon=&umkreis=50` | Offene Bauausschreibungen und vergebene Bauaufträge öffentlicher Auftraggeber im Umkreis (10 bis 200 km), mit Frist, Auftraggeber, Link zur Bekanntmachung und zu den Unterlagen, Auftragnehmer und Auftragswert |
| `GET /api/v1/feed/vergabe?lat=&lon=&umkreis=&gewerk=` | Dieselbe Auswahl offener Bauausschreibungen als Atom-Feed zum Abonnieren |
| `GET /api/v1/standort?lat=&lon=` | Standort-Check für die Baustelle: geologische Einheit, Boden und oberer Grundwasserleiter aus den Übersichtskarten der BGR, Lage in einer Hochwassergefahrenfläche (BfG), Schutzgebiete am Punkt (BfN), Baugenehmigungen im Kreis über zehn Jahre |
| `GET /api/v1/energie?lat=&lon=&umkreis=5` | Stromerzeugungsanlagen und Speicher ab 100 kW im Umkreis (1 bis 25 km), in Betrieb und in Planung, und Zahl der Solaranlagen im Kreis (Marktstammdatenregister) |
| `GET /api/live/bauwetter-kalender?lat=&lon=` | Bauwetter als Kalender (iCalendar): Tage mit Frost, viel Regen oder starken Böen als ganztägige Termine |
| `GET /api/v1/wetterrueckblick?lat=&lon=&von=&bis=` | Gemessenes Wetter vergangener Tage an der nächsten DWD-Station, je Tag für 6 bis 18 Uhr ausgewertet (Frost, Regen, Böen), mit Zählung; höchstens 92 Tage, auch `format=csv`. Für Bautagebuch und Behinderungsanzeige, kein amtliches Gutachten. |
| `GET /api/v1/feed/fristen?lat=&lon=&umkreis=&gewerk=` | Abgabefristen der offenen Ausschreibungen als Kalender (iCalendar). |
| `GET /api/live/bauwetter?lat=&lon=` | Vorhersage für sieben Tage, ausgewertet für die Arbeitszeit 6 bis 18 Uhr: Temperatur, Niederschlag, Böen und feste Merkmale (Frost, unter 5 °C, viel Regen, starke Böen) |
| `GET /api/v1/bodenrichtwert?lat=&lon=` | Bodenrichtwerte der Zone am Punkt aus dem offenen Dienst des Landes (Berlin, Brandenburg, Hessen, Mecklenburg-Vorpommern, Niedersachsen, Nordrhein-Westfalen, Sachsen, Thüringen); für die übrigen Länder `abgedeckt: false` mit Grund |
| `GET /api/v1/gemeinde?lat=&lon=` oder `?ags=` | Gemeinde am Punkt mit Einwohnern, Fläche, Wohngebäuden, Wohnungen, Beschäftigten am Arbeitsort und Hebesätzen (Regionalstatistik, Grenzen BKG) |
| `GET /api/v1/gemeinden?kreis=&format=csv` | Alle Gemeinden eines Kreises mit denselben Kennzahlen als Tabelle |
| `GET /api/v1/breitband?lat=&lon=` | Festnetz-Internet in der 100-m-Zelle: Anteil der Haushalte und Gewerbestandorte mit mindestens 50, 100 und 1.000 Mbit/s und mit Glasfaser, aus dem Breitbandatlas der Bundesnetzagentur (Stand 30. Juni 2026, Meldung der Anbieter); im Block `mobilfunk` die Zahl der Netzbetreiber mit 2G, 4G und 5G in der Zelle (Mobilfunk-Monitoring) |
| `GET /api/v1/laerm?lat=&lon=` | Lärm am Punkt, berechnet: Schienenlärm bundesweit (Eisenbahn-Bundesamt, Runde 4) und Straßenlärm in Hamburg (Lärmkarte 2022 der Stadt, 10-m-Raster) und Berlin (Strategische Lärmkarten 2022, Abfrage beim Geoportal Berlin) sowie in Nordrhein-Westfalen, Niedersachsen, Hessen, Sachsen, Brandenburg und Thüringen (Lärmkartierung 2022, Abfrage beim Kartendienst des Landes, meist nur Hauptverkehrsstraßen), je Pegelklasse über 24 Stunden und nachts; Straßenlärm anderer Länder fehlt |
| `GET /api/v1/haltestellen?lat=&lon=&radius=500` | Haltestellen im Umkreis (50 bis 2000 m) mit Verkehrsmitteln, Linien und Abfahrten an einem Werktag, Samstag und Sonntag laut Soll-Fahrplan |
| `GET /api/v1/unfaelle?lat=&lon=&radius=300` | Unfälle mit Personenschaden im Umkreis (50 bis 1000 m) aus dem Unfallatlas, mit Summen je Jahr, Kategorie und Beteiligung und den einzelnen Punkten |
| `GET /api/live/baustellen` | Gemeldete Baustellen und Sperrungen aus Hamburg, Baden-Württemberg, Berlin, Brandenburg, Sachsen, Schleswig-Holstein und den Städten Rostock, München, Ingolstadt, Aachen, Dortmund und Münster mit Zeitraum und Geometrie |
| `GET /api/v1/ort?lat=&lon=` | Ortsauskunft: alles, was an einer Koordinate gilt, in einer Antwort (Wetter, Warnungen im Kreis, Niederschlag aus dem Radar, nächste Luftmessstation, nächster Pegel der Länder, Zensus-Zelle 1 km, Verweis auf die Starkregenkarte, Kreiswerte). Jeder Block mit Quelle, Lizenz und der Angabe, wofür er gilt; fällt ein Dienst aus, steht dort `fehler` |
| `GET /api/v1/umfeld?lat=&lon=&radius=` | Schulen, Kitas, Praxen, Apotheken, Krankenhäuser, Supermärkte, Baumärkte, Wertstoffhöfe und Tankstellen im Umkreis: je Art die Zahl und die nächsten drei (OpenStreetMap, ODbL; `python3 tools/umfeld/build.py`). |
| `GET /api/v1/baeume?lat=&lon=&radius=` | Straßenbäume im Umkreis mit Art, Pflanzjahr, Kronendurchmesser und Stammumfang (bisher nur Hamburg) |
| `GET /api/v1/gitter?lat=&lon=` | Zensus-2022-Werte der 1-km-Gitterzelle: Einwohner, Miete, Leerstand, Eigentümerquote, Durchschnittsalter. Im Block `zelle_100m` dasselbe für die 100-m-Zelle (`python3 tools/gitter/build100.py`). Dieselben Werte stehen in `v1/punkt` unter `gitter_1km` |
| `GET /api/live/wetter?lat=&lon=` | Aktuelles Wetter der nächsten DWD-Station, 10 Minuten zwischengespeichert |
| `GET /api/live/pegel` | Aktuelle Wasserstände aller Pegel des Bundes, 5 Minuten zwischengespeichert |
| `GET /api/live/warnungen` | Amtliche Wetterwarnungen des DWD je Kreis mit Stufe 1 bis 4, 5 Minuten zwischengespeichert |
| `GET /api/live/luft` | Luftqualitätsindex und Messwerte der jüngsten Stunde je Messstation (rund 420 Stationen) |
| `GET /api/live/hochwasser` | Hochwasserklasse an rund 1.300 Pegeln der Länder |
| `GET /api/live/radar` | Jüngstes gemessenes Radarbild des DWD (1-km-Raster, gepackt); mit `?lat=&lon=` der Verlauf am Ort samt Kurzfristvorhersage bis zwei Stunden |
| `GET /api/live/strom` | Stromerzeugung nach Energieträgern und Netzlast, jüngste vollständige Viertelstunde |

Jedes Modul nennt Wert, Einheit, Bezugsjahr, Bundeswert, Lizenz und Hinweise. Adressen werden nirgends gespeichert.

## Wie sich die Seite aktuell hält

- Wetter, Wetterwarnungen, Luftqualität, Hochwasserlage, Strommix und Wasserstände holt die Seite über `functions/api/live/` und erneuert sie alle
  sechs Minuten, solange sie sichtbar ist.
- Die Kreisdaten lädt die Seite beim Öffnen aus `public/data/ebenen.json` und `public/data/kreise.json`.
  Wer diese Dateien auf `main` ersetzt, aktualisiert Seite und Schnittstelle zugleich. Die Kreisgrenzen
  liegen in `public/data/karte.topo.json`, das Skript der Karte in `public/app/app.js`, die Stile in `public/app/karte.css`.
- Die Statistiken selbst (Kriminalität, Unfälle, Zensus) erscheinen jährlich oder seltener und werden noch
  von Hand eingespielt.

## Stand der Prüfung

Geprüft am 8. Dezember 2026 mit `wrangler pages dev` und einem echten Browser (Desktop und Handy-Format):

- Schnittstelle: `npm test` läuft. `/api/live/wetter` (Bright Sky) und `/api/live/pegel` (Pegelonline, 692 Pegel)
  liefern gegen die echten Dienste Werte; die Feldnamen stimmen.
- Seite: Straßenkarte (OpenFreeMap), Hamburger Gebäudekacheln, Bahnnetz, Pegel und Leitungen erscheinen.
  Die Leitungen kommen aus den aktuellen Kachelquellen von Open Infrastructure Map (`map/power`, `map/telecoms`).
- Reiter „Jetzt“: Wetterwarnungen, Luftqualität und Strommix sind am 9. Dezember 2026 gegen die echten Dienste geprüft.
- Deploy: Cloudflare Pages baut aus diesem Repo (Produktion `main`, https://lagebild-dah.pages.dev). Die
  Schnittstelle und die Gebäudekacheln antworten dort mit echten Daten.
- Nicht geprüft: die Adresssuche (Photon war aus der Prüfumgebung nicht erreichbar).

## Was fehlt

- Bäume, Lärm, Hochwasser, Breitband: Daten noch nicht eingebunden.
- Fahrende Bahnen: Laut dem Projekt HamburgUnderground3D erlaubt die Echtzeit-Schnittstelle des hvv
  keine Weitergabe ohne schriftliche Zustimmung der Hochbahn. Vor einer Einbindung die Bedingungen selbst prüfen.
- Echte Schatten und Dachformen: Die Gebäude werden nach Sonnenstand beleuchtet, werfen aber keinen Schatten.
- 3D-Stadtmodelle weiterer Städte: bisher nur Hamburg, sonst Gebäude aus OpenStreetMap.

## Daten und Lizenzen

Für die Daten braucht niemand eine Genehmigung; es gelten die Lizenzen der Quellen. CC0 und dl-de/zero-2-0: keine Bedingungen. dl-de/by-2-0 und CC BY 4.0: Quelle nennen, Lizenz verlinken, Veränderung kenntlich machen. ODbL (OpenStreetMap): „© OpenStreetMap-Mitwirkende“ nennen, abgeleitete Datenbanken öffentlich nur unter ODbL weitergeben. „Nur nicht kommerziell“: nur ohne Gewinnabsicht, in der Schnittstelle erst mit `nutzung=nichtkommerziell`; wird das Projekt kommerziell, müssen diese Quellen heraus. Jede Antwort nennt `quelle` und `lizenz`; Einzelheiten unter `quellen.html#weiternutzung`. Der Code steht unter der Apache License 2.0 (`LICENSE`).

| Daten | Quelle | Lizenz |
|---|---|---|
| Kriminalität 2019 und 2025 | PKS Bundeskriminalamt, Tabelle 01 Kreise, direkt aus den Dateien von bka.de (`python3 tools/kriminalitaet/build.py`) | dl-de/by-2-0 |
| Bevölkerung je Kreis | Einwohnerzahlen aus den PKS-Tabellen des BKA (aus Fällen und Häufigkeitszahl zurückgerechnet) | dl-de/by-2-0 |
| Verkehrsunfälle 2024 | Unfallatlas, Statistische Ämter des Bundes und der Länder; Kreissummen mit `tools/unfaelle/build.py` aus den Unfallorten gezählt | dl-de/by-2-0 |
| Wohnen je Kreis | Zensus 2022, Regionaltabelle Gebäude und Wohnungen (`python3 tools/zensus_kreise/build.py`) | dl-de/by-2-0 |
| Durchschnittsalter je Kreis | Regionalstatistik, Tabelle 12411-07-01-4, Stichtag 31.12.2025 (`python3 tools/alter/build.py`) | dl-de/by-2-0 |
| Kreisgrenzen | © GeoBasis-DE / BKG (VG250) | dl-de/by-2-0 |
| Gebäude Hamburg | Freie und Hansestadt Hamburg, Landesbetrieb Geoinformation und Vermessung: 3D-Gebäudemodell LoD2-DE, Ausgabe vom 28. April 2026, unmittelbar aus den Dateien der Stadt (`tools/hamburg/build.py`) | dl-de/by-2-0 |
| Straßenbäume Hamburg | Freie und Hansestadt Hamburg, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft: Straßenbaumkataster, Abruf vom 10. Dezember 2026 (`tools/hamburg/baeume.py`) | dl-de/by-2-0 |
| Straßenlärm Hamburg | Freie und Hansestadt Hamburg, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft: Lärmkarten Hamburg 2022 (§ 47c BImSchG), als 10-m-Raster (`tools/laerm_hh/build.py`) | dl-de/by-2-0 |
| Straßenlärm Berlin | Land Berlin, Umweltatlas: Strategische Lärmkarten 2022, Abfrage am Punkt beim Geoportal Berlin | dl-de/zero-2-0 |
| Bahnen Hamburg nach Fahrplan | Hamburger Verkehrsverbund (hvv): Fahrplandaten (GTFS), Ausgabe vom 20. November 2026, Soll-Fahrplan ohne Echtzeit (`tools/hamburg/fahrplan.py`) | dl-de/by-2-0 |
| Bahnnetz Hamburg | © OpenStreetMap-Mitwirkende; hvv Fahrplandaten (GTFS), Transparenzportal Hamburg | ODbL; dl-de/by-2-0 |
| Straßenkarte, Gebäude sonst | OpenFreeMap, © OpenMapTiles, © OpenStreetMap-Mitwirkende | ODbL |
| Leitungen | Open Infrastructure Map auf Basis von OpenStreetMap (Kacheln `map/power` und `map/telecoms`); Bereitstellung nach bestem Bemühen, keine zugesagte Verfügbarkeit | ODbL |
| Adresssuche | Photon (komoot) auf Basis von OpenStreetMap | ODbL |
| Wetter | Deutscher Wetterdienst über Bright Sky | CC BY 4.0 (laut dwd.de, Rechtliche Hinweise) |
| Wetterwarnungen | Deutscher Wetterdienst über Bright Sky | CC BY 4.0 |
| Luftqualität | Umweltbundesamt mit Daten der Messnetze der Länder und des Bundes (API v4); Zuordnung zu Kreisen durch dieses Projekt | dl-de/by-2-0 |
| Hochwasserlage | Länderübergreifendes Hochwasserportal (LHP), Hochwasserzentralen der Länder; Beta-Schnittstelle | CC BY 4.0 |
| Regenradar | Deutscher Wetterdienst, Radarkomposit RV, über Bright Sky | CC BY 4.0 |
| Starkregen-Hinweiskarte | Bundesamt für Kartographie und Geodäsie (BKG), als Kartendienst (WMS) eingebunden; 14 Länder, ohne Bayern und Baden-Württemberg | dl-de/by-2-0 |
| Strommix | Bundesnetzagentur \| SMARD.de | CC BY 4.0 |
| Wasserstände | Pegelonline, Wasserstraßen- und Schifffahrtsverwaltung des Bundes | dl-de/zero-2-0 (laut pegelonline.wsv.de, Nutzungsbedingungen) |

## Zensus-Gitter 1 km

`python3 tools/gitter/build.py` lädt fünf Gitterdateien des Zensus 2022 direkt von destatis.de und schreibt `public/data/gitter/`
(je Feld ein gepacktes Raster für die Karte, dazu Blöcke von 32 x 32 Zellen für die Schnittstelle, zusammen rund 7 MB).
Quelle: Statistische Ämter des Bundes und der Länder, Stichtag 15. Mai 2022, Lizenz dl-de/by-2-0.
Auf der Karte erscheint das Gitter für Miete, Leerstand und Durchschnittsalter ab der Stadtansicht; ein Klick zeigt die Werte der Zelle.
Die Farbklassen sind nach Einwohnern gewichtet. Zellen ohne veröffentlichten Wert bleiben leer; Werte mit eingeschränktem Aussagewert
(in den Originaldateien „KLAMMERN“) sind in der Schnittstelle mit `eingeschraenkt` und auf der Seite mit Stern gekennzeichnet.
Die Umrechnung der Koordinaten (ETRS89-LAEA, EPSG:3035) ist gegen das Rechenbeispiel der EPSG getestet.
Das 100-m-Gitter ist noch nicht eingebaut; dafür wären Kacheln (PMTiles auf R2) nötig. Die Kreiswerte der Wohn-Ebenen stammen weiter aus der Aufbereitung Dritter.

## Für Bauunternehmen

Erste Zielgruppe mit eigenem Block in der Ortsauskunft (direkt unter der Kurzliste, `loadBau()` in `app/app.js`):

- **Öffentliche Bauaufträge.** `python3 tools/vergabe/build.py` lädt die Tagesexporte des Bekanntmachungsservice des Bundes (oeffentlichevergabe.de, Lizenz CC0 laut Datensatz und Open-Data-Richtlinie der Seite) und schreibt die Bekanntmachungen der Art Bauleistung der letzten 60 Tage nach `public/data/vergabe.json`: Ausschreibungen mit Auftraggeber, Angebotsfrist (aus dem eForms-XML), Link zu den Vergabeunterlagen und geschätztem Wert, Zuschläge mit Auftragnehmer und Auftragswert, soweit gemeldet. Schon geladene Tage werden nicht erneut geholt; der Daten-Workflow läuft zweimal täglich. `v1/vergabe` wählt nach Entfernung zum Mittelpunkt des Kreises (NUTS 3, Punkte von Eurostat/GISCO). Grenzen: Die Lage ist der Kreis des Erfüllungsorts, nicht die Baustelle; Aufträge unterhalb der EU-Schwellen sind enthalten, aber nicht vollständig, weil nur oberhalb eine Meldepflicht an den Dienst besteht; fehlt die Frist in den Daten, gilt eine Ausschreibung 21 Tage nach Veröffentlichung als offen. Maßgeblich ist immer die Bekanntmachung beim Auftraggeber.
- **Bauwetter.** `live/bauwetter` wertet die Vorhersage des DWD (über Bright Sky, CC BY 4.0) für die Arbeitszeit von 6 bis 18 Uhr aus und setzt feste Merkmale: Frost, unter +5 °C (Grenze für Beton- und Mauerarbeiten nach DIN EN 13670 mit DIN 1045-3), ab 5 mm Niederschlag, Böen ab 50 und ab 72 km/h. Die Schwellen stehen in der Antwort; Grenzwerte für Kran und Gerüst nennt die Seite bewusst nicht, sie stehen in der Betriebsanleitung.
- Schon vorhanden und für die Baustelle nützlich: Sperrungen und Baustellen im Umfeld, Arbeitsstellen auf Autobahnen, Starkregen-Hinweiskarte, Leitungen in der Karte.

`v1/vergabe` nimmt `gewerk=` (rohbau, tiefbau, erdbau, gleis, dach, elektro, hls, ausbau, sonstiges; Zuordnung nach CPV-Code, bei allgemeinem Code nach Stichwort im Titel) und liefert außerdem Vorinformationen (angekündigte Vorhaben) und eine Marktübersicht (Auftragnehmer mit den meisten gemeldeten Zuschlägen, Auftraggeber mit den meisten Bekanntmachungen im Umkreis). Abonnieren ohne Anmeldung: Feed und Kalender, siehe Tabelle oben; gespeichert wird nichts.
- **Baupreise.** `v1/baupreise` und der Rechner auf `bau.html`: acht Preisindizes für Bauwerke des Statistischen Bundesamts (2021 = 100, vierteljährlich, Bundesdurchschnitt) aus den Seiten bpr110 und bpr210 von destatis.de (`python3 tools/baupreise/build.py`, nach jeder Veröffentlichung von Hand; Verbreitung mit Quellennachweis gestattet). Die eigenen Raten stimmen für das 3. Quartal 2026 mit denen des Amtes überein (geprüft im Test). Indizes einzelner Bauarbeiten stehen nur in GENESIS-Online, das seit 2025 ein Benutzerkonto verlangt.
- **Baumarkt im Kreis.** Block `baumarkt` in `v1/standort` (`tools/baumarkt/build.py`): Betriebe, tätige Personen und Umsatz im Bauhauptgewerbe und Kaufwerte für Bauland je Kreis aus der Regionalstatistik.
- **Denkmalschutz.** `v1/denkmal` (`lib/denkmal.js`): Denkmäler am Punkt aus den offenen Denkmalkarten von Hamburg, Berlin, Hessen und Nordrhein-Westfalen (dort Liste im Aufbau, Gegenden ohne Einträge heißen „nicht erfasst“); die übrigen Länder stehen mit Begründung in `OHNE` (`docs/recherche/denkmal.md`).
- **Baustoffpreise.** `v1/baustoffpreise` (`tools/baustoffpreise/build.py`): Erzeugerpreisindizes von 27 Baustoffen und Diesel aus dem monatlichen Statistischen Bericht von Destatis, mit Rechner auf `bau.html`.
- **Anfahrt mit Lkw.** `v1/anfahrt` (`lib/anfahrt.js`, `tools/anfahrt/build.py`): in OpenStreetMap erfasste Durchfahrtshöhen, Gewichts-, Achslast-, Breiten- und Längengrenzen und Lkw-Verbote im Umkreis (rund 103.000 Einträge). Ausdrücklich nur Hinweisliste, keine Aussage „Anfahrt frei“.
- **Starkregen, Geländehöhe, Radon.** Drei neue Blöcke in `v1/standort`: Wassertiefe am Punkt aus der Hinweiskarte Starkregengefahren (BKG, 14 Länder), Höhe aus dem DGM200 (BKG) und Radon-Vorsorgegebiet laut Karte des BfS. Geprüft in Hamburg, Köln, München, Schwarzenberg, Saarbrücken und an der Zugspitze.
- **Wassertiefe bei Hochwasser.** Block `ueberflutungstiefe` in `v1/standort` (`lib/ueberflutung.js`): Klasse der Wassertiefe bei häufigem Hochwasser, HQ100 und Extremhochwasser aus den Hochwassergefahrenkarten aller 16 Länder (BfG, „Überflutungstiefen-DE“, 3. Zyklus HWRM-RL, GeoNutzV). `python3 tools/ueberflutung/build.py --arbeit <Ordner>` lädt die Länder nacheinander (zusammen rund 9 GB; braucht gdal-bin), rastert auf 20 m (EPSG:3035) und schreibt lauflängenkodierte Blöcke von 20 km nach `public/data/ueberflutung/b/`; von Hand erneuern, `/api/status` mahnt nach 200 Tagen. Ohne Hochwassergefahrenkarte (kleine Gewässer, Starkregen) steht dort nichts. Geprüft gegen den Landesdienst in Bayern (Passau, Regensburg, Würzburg, Rosenheim, Kelheim): gleiche Klassen bis auf Kanten der Flächen und Stellen, an denen sich Flächen überlappen; dort nimmt das Raster die größere Tiefe. Die Seite zeigt die Tiefen des Landes, wo vorhanden, direkt darunter.
- **Flurstücke.** `v1/flurstueck` (`lib/flurstueck.js`): Flurstück am Punkt aus den offenen Katasterdiensten von 15 Ländern (ohne Eigentümer), in jedem Land mit einer echten Abfrage geprüft; Bayern hat keinen offenen Dienst. Prüfstand in `docs/recherche/flurstueck.md`.
- **Bebauungspläne.** `v1/bebauungsplan` (`lib/bebauungsplan.js`): Pläne am Punkt aus den offenen Diensten von neun Ländern (Rheinland-Pfalz seit 11. Dezember 2026, ohne Datum der Rechtskraft), mit echten Abfragen in jedem Land geprüft (Hamburg, Berlin, Dortmund, Cottbus, Karlsruhe, Dermbach, Altentreptow, Flensburg; je ein Punkt ohne Plan). Dazu eigene Dienste von Frankfurt am Main, Dresden, Freiburg im Breisgau und dem Landkreis Fulda. Vollständig nur Hamburg, Berlin und diese vier; Prüfstand und nicht nutzbare Länder in `docs/recherche/bebauungsplan.md`.
- **Wasserschutz.** Block `wasserschutz` in `v1/standort`: Trinkwasser- und Heilquellenschutzgebiete und Überschwemmungsgebiete am Punkt aus dem INSPIRE-Dienst „AM“ der BfG (GeoNutzV, Quellenvermerk „WasserBLIcK/BfG & Zuständige Behörden der Länder“ mit Abfragedatum). Geprüft: Berlin-Tegel, Hamburg-Curslack, Haar bei München, Elbwiesen Dresden; ohne Schutzzone, Flächendeckung laut Dienst nicht überall gewährleistet.
- **Schutzgebiete.** Block `schutzgebiete` in `v1/standort`: Naturschutz- und Landschaftsschutzgebiete, Natura 2000, Nationalparke, Nationale Naturmonumente, Biosphärenreservate und Naturparke am Punkt aus dem WMS des Bundesamts für Naturschutz (GeoNutzV; laut Dienst „nicht für Planungszwecke geeignet“). Der Dienst sperrt Abrufe aus der Cloud-Sitzung (403), geprüft wird deshalb über die Vorschau. Wasserschutzgebiete fehlen.
- **Verkehr an Fernstraßen.** `v1/zaehlstellen` nennt die nächsten automatischen Dauerzählstellen der BASt (Autobahnen, Bundesstraßen) mit Kfz und Schwerverkehr je Tag im Jahresmittel 2025 (CC BY 4.0). `python3 tools/zaehlstellen/build.py` erneuert die Datei einmal im Jahr.
- **Altlasten.** `v1/altlasten` (`lib/altlasten.js`, seit 11. Dezember 2026) nennt Altablagerungen, Rüstungsaltlasten und Verdachtsflächen von Bohr- und Ölschlammgruben im Umkreis (Standard 500 m, höchstens 2 km), zuerst für Niedersachsen aus dem NIBIS des LBEG (WFS, CC BY 4.0); Namen der Ablagerungen und Betreiber bleiben weg. Altstandorte und das vollständige Kataster führen die unteren Bodenschutzbehörden.
- **Bohrungen.** `v1/bohrungen` nennt vorhandene Bohrungen im Umkreis (Tiefe, Jahr, Zweck) aus den Aufschlussdatenbanken von Nordrhein-Westfalen, Sachsen, Brandenburg (dl-de/by-2-0), Berlin (dl-de/zero-2-0) und Schleswig-Holstein (CC BY 4.0), seit 11. Dezember 2026 auch Niedersachsen (Bohrdatenbank des LBEG per WFS, drei Fachbereiche, CC BY 4.0); seit 11. Dezember 2026 dazu Hamburg, Baden-Württemberg, Bayern, Mecklenburg-Vorpommern, Sachsen-Anhalt und Thüringen aus dem INSPIRE-Datensatz der BGR (German Borehole Locations, GeoNutzV, rund 1,15 Millionen Bohrungen mit Tiefe und Zweck, ohne Jahr): `python3 tools/bohrungen_gbl/build.py [Ordner]` lädt sechs ZIP-Dateien (290 MB, 2,5 Minuten, braucht lxml und pyproj) und schreibt `public/data/bohrungen/` (Blöcke von 0,1 Grad, 35 MB); von Hand erneuern, `/api/status` mahnt nach 401 Tagen.
- **Bemessungsregen.** Block `bemessungsregen` in `v1/standort`: Starkniederschlagshöhen und Regenspenden aus KOSTRA-DWD-2020 (DWD, CC BY 4.0) für 15 Minuten, 60 Minuten und 24 Stunden bei Wiederkehrzeiten von 1 bis 100 Jahren, bundesweit je Rasterfeld von 5 km. Hamburg gegen die Originaltabelle geprüft.
- **Bodenkarte des Landes.** `v1/boden` nennt die Kartiereinheit der Bodenkarte am Punkt für Nordrhein-Westfalen, Niedersachsen, Hessen, Rheinland-Pfalz, Sachsen (je 1:50.000), Bayern (1:25.000) und Berlin (Umweltatlas); in Nordrhein-Westfalen mit Grundwasser- und Staunässestufe, Eignung für Versickerung und Verdichtungsempfindlichkeit. Seit 11. Dezember 2026 auch Niedersachsen (BK50 des LBEG, CC BY 4.0) mit Bodentyp, mittlerem Grundwasserhoch- und -niedrigstand und der Einstufung sulfatsaurer Böden samt Erkundungsempfehlung (Feld `sulfatsauer`).
- **Wasserschutzzonen und Überschwemmungsgebiete.** `v1/wasserrecht` nennt am Punkt das Wasserschutzgebiet mit Schutzzone und das festgesetzte Überschwemmungsgebiet aus den Diensten von Hamburg, Berlin, Sachsen, Hessen, Bayern (ohne Zone), Nordrhein-Westfalen (nur Überschwemmungsgebiete), Niedersachsen, Schleswig-Holstein und Brandenburg.
- **Wärmeplanung.** `v1/waerme` nennt für Hamburg, Berlin und Köln (WFS der Stadt, seit 11. Dezember 2026), wie die kommunale Wärmeplanung das Gebiet einstuft, welche Wärmenetze es gibt und wer sie betreibt. Für Bayern (LfU), seit 11. Dezember 2026 Niedersachsen (LBEG, CC BY 4.0) und seit 12. Dezember 2026 Sachsen-Anhalt (LAGB, CC BY 4.0) steht statt der Wärmeplanung, was die Geothermie-Karten des Landes am Punkt für Erdwärmesonden und -kollektoren sagen (`nur_geothermie`).
- **Sanierungs- und Erhaltungsgebiete, Aufgrabeverbote.** `v1/satzungen` nennt für Berlin und Hamburg Sanierungs-, Erhaltungs- und Entwicklungsgebiete am Punkt; in Berlin dazu die gemeldeten Aufgrabeverbote im Umkreis von 150 m. Dazu Frankfurt am Main (Erhaltungssatzungen und Zone der Stellplatzsatzung, Feld `stellplatz`), Köln (soziale Erhaltungssatzungen und Stellplatz-Reduktionsflächen; die Kölner Dienste antworten der Cloud-Sitzung nicht, wohl aber Cloudflare), Rostock und Trier (Sanierungsgebiete). Städte werden über `kreisFuerRegister()` in `lib/gemeinde.js` an der Gemeindegrenze erkannt, weil die vereinfachten Kreisgrenzen Randlagen dem Nachbarkreis zuordnen.
- **Grundwasser.** `v1/grundwasser` nennt den Flurabstand am Punkt aus den Kartendiensten von Berlin (dl-de/zero-2-0, mit zu erwartendem höchsten Grundwasserstand) und Hamburg (dl-de/by-2-0). Andere Länder: kein offener Punktdienst gefunden.
- **Bergbau und Georisiken.** `v1/georisiko` fragt am Punkt den offenen Dienst der Berg- oder Geologiebehörde ab: Sachsen (Hohlraumkarte des Oberbergamts), Brandenburg (Altbergbau, Baubeschränkungsgebiete, LBGR), Bayern (Gefahrenhinweiskarte des LfU, CC BY 4.0), Rheinland-Pfalz (Erdbebenzonen des LGB), Nordrhein-Westfalen (Gefährdungspotenziale des Untergrundes, je Planquadrat von 500 m). Jedes Land führt andere Themen; neun Länder sind nicht abgedeckt. Hinweiskarten, kein Gutachten. Seit 12. Dezember 2026 auch Sachsen-Anhalt (LAGB, CC BY 4.0: Bergbauberechtigungen, Subrosion). Seit 11. Dezember 2026 auch Niedersachsen (Geogefahren des LBEG, CC BY 4.0: Erdfallgefährdung, Salzstockhochlagen, Erdfälle und Massenbewegungen im Umkreis von 500 m); die Bodenkarte Niedersachsen nennt zusätzlich Bodenklassen nach DIN 18300:2012 und setzungsempfindlichen Baugrund.
- **Standort-Check.** `v1/standort` fragt am Punkt die Kartendienste der BGR (GÜK250, HÜK250, BÜK200) und der BfG (Hochwassergefahrenflächen, INSPIRE NZ) per WMS GetFeatureInfo ab, beide unter der GeoNutzV. Es sind Übersichtskarten 1:200.000 bis 1:250.000: kein Grundwasserstand, kein Ersatz für ein Baugrundgutachten. Schnee-, Wind- und Erdbebenzonen fehlen, weil DIBt-Tabellen und DIN-Zonenkarte nicht frei verwendbar sind. `python3 tools/baugenehmigungen/build.py` holt die Tabelle 31111-01-02-4 der Regionalstatistik (dl-de/by-2-0) und schreibt `public/data/baugenehmigungen.json` (400 Kreise, 2014 bis 2023, neue Wohngebäude und Wohnungen darin).
- **Energieanlagen.** `python3 tools/energieanlagen/build.py` fragt die öffentliche Einheitenübersicht des Marktstammdatenregisters ab (Bundesnetzagentur, dl-de/by-2-0): alle Einheiten ab 100 kW in Betrieb oder in Planung als Punkte (`public/data/energie/`, Kacheln von 0,5 Grad) und je Kreis die Zahl der Solaranlagen. Kleine Anlagen natürlicher Personen bis 30 kW haben im Register keinen veröffentlichten Standort unterhalb der Gemeinde, deshalb gibt es dafür nur die Zahl. Betreibernamen werden nicht übernommen. Der Abruf dauert rund eine halbe Stunde.

Seiten neben der Karte: `quellen.html` (alle Quellen mit Herausgeber, Lizenz, Stand, Verarbeitung und Grenzen), `ueber.html`, `impressum.html`, `datenschutz.html`. Die Angaben des Betreibers stehen in `public/data/betreiber.json`. Schriften und Programmbibliotheken liefert die Seite selbst aus (`public/vendor/`).

Noch offen für diese Zielgruppe: Baugrund und Grundwasser, Schnee- und Windlastzonen, Bodenrichtwerte, Bebauungspläne, private Bauvorhaben (Baugenehmigungen gibt es offen nur als Statistik je Kreis).

## Haltestellen an der Adresse

`python3 tools/haltestellen/build.py` lädt den deutschlandweiten Soll-Fahrplan (DELFI e. V., als GTFS aufbereitet von gtfs.de, CC BY 4.0; rund 370 MB) und zählt je Haltestelle die Abfahrten an drei Stichtagen: dem ersten Dienstag der Daten außerhalb der Weihnachtsferien und dem Samstag und Sonntag danach. Ergebnis sind Kacheldateien in `public/data/haltestellen/` (0,2 Grad Kantenlänge, derzeit 248.592 Haltestellen; Format im Skript). `v1/haltestellen` liefert die Haltestellen im Umkreis, `v1/ort` die acht nächsten in 1 km, die Seite nennt die nächste Haltestelle in der Kurzliste und zeigt sie als grüne Ringe in der Karte. Grenzen: Es ist der Soll-Fahrplan, keine Echtzeit; alle Steige und Richtungen einer Haltestelle zählen zusammen; gleichnamige Haltestellen an einem Knoten (etwa Bahnhof und Straßenbahnhalt davor) stehen in den Daten getrennt; Baufahrpläne an den Stichtagen gehen in die Zahl ein; die Entfernung ist Luftlinie. Schienenverkehr hat in den Daten nur die Art „Bahn“ (S-Bahn, Regional- und Fernverkehr zusammen).

## Unfälle an der Adresse

`python3 tools/unfaelle/build.py` lädt die Unfallorte der letzten drei Jahre (derzeit 2023 bis 2025, 810.574 Unfälle) direkt aus dem Unfallatlas der Statistischen Ämter des Bundes und der Länder (opengeodata.nrw.de, dl-de/by-2-0) und schreibt sie als kleine Kacheldateien nach `public/data/unfaelle/` (0,2 Grad Kantenlänge, 6 Bytes je Unfall; Format im Skript). `v1/unfaelle` zählt im Umkreis einer Koordinate, `v1/ort` nennt die Summen im Umkreis von 300 m, die Karte zeigt die Punkte und den Umkreis. Enthalten sind nur Unfälle mit Personenschaden, die die Polizei mit Koordinate erfasst hat; der Unfallatlas deckt rund 92 % der amtlichen Zahl ab (2024: 268.519 gegen 290.701). Die Zahl sagt nichts über Ursache oder Verkehrsmenge; die Seite bewertet sie deshalb nicht farblich. Die Kreisebenen „Verkehrsunfälle“ beruhen auf derselben Quelle: Die Datei für 2024 hat genau die 268.519 Unfälle der Kreissummen.

Flächige Überlagerungen (Regenradar, Starkregen, Zensus-Gitter) liegen in der Ebenenfolge über den 3D-Gebäuden (`ueberHaus()`), damit Häuser sie in der Stadtansicht nicht verdecken.

## Bauprojekte im Verkehr

Der Knopf 🚧 zeigt drei Gruppen, einzeln schaltbar:

- **Baustellen**: gemeldete Baustellen und Sperrungen aus Hamburg (Baustellen-WFS der Behörde für Verkehr und Mobilitätswende), Baden-Württemberg (MobiData BW) und Berlin (Verkehrsinformationszentrale), alle dl-de/by-2-0, gebündelt in `GET /api/live/baustellen` (15 Minuten zwischengespeichert). Je Meldung Titel, Zeitraum, Text, Punkt und, wo geliefert, Linie; abgelaufene Meldungen fallen weg, künftige sind als geplant markiert. Andere Länder bieten ihre Baustellen nicht offen und ohne Anmeldung an; dort bleibt die Ebene leer. Fällt ein Dienst aus, nennt die Antwort das unter `quellen`.
- **Straßen im Bau**: Straßen, die in OpenStreetMap als im Bau erfasst sind (`highway=construction`; in den Kacheln von OpenFreeMap die Klassen `motorway_construction` bis `minor_construction` der Ebene `transportation`). Das ist der Stand der Kartendaten, von Freiwilligen gepflegt: keine amtliche Auskunft, keine Fertigstellungstermine, nicht jede Tagesbaustelle. Lizenz: © OpenStreetMap-Mitwirkende, ODbL.
- **Arbeitsstellen auf Autobahnen** (mit „Baustellen“ geschaltet): bundesweit die meldepflichtigen Arbeitsstellen ab vier Tagen Dauer aus dem Verkehrsanalysesystem der BASt (DATEX II über die Mobilithek, CC BY 4.0, Eingabe durch die Autobahn GmbH). Die Meldungen nennen keine Koordinaten, sondern Punkte der Location Code List der BASt (CC BY 4.0); `python3 tools/arbeitsstellen/build.py` verbindet diese Punkte zu Linien und schreibt `public/data/arbeitsstellen.json`. Die Lage ist deshalb auf Anschlussstellen genau, nicht auf den Meter; Meldungen ohne verwertbare Ortsangabe und Linien über 45 km (falsch zugeordnete Punkte) fallen weg, die Zahl steht in `meta.ohne_lage`. Tagesbaustellen fehlen.
- **Bahnstrecken im Bau** (mit „Im Bau“ geschaltet): Abschnitte, die DB InfraGO in ihren Infrastrukturdaten mit Bauzustand „im Bau“ führt (GeoPackage über die Mobilithek, CC BY 4.0, Datei vom 4. Dezember 2026). `python3 tools/bahnbau/build.py` lädt die Datei, rechnet von UTM 32 um und schreibt `public/data/bahnbau.json` (70 Abschnitte auf 21 Strecken; manche Abschnitte sind je Gleis einzeln geführt). Die Quelle erklärt nicht, ob auch Umbau im Bestand gemeint ist; Bauzeiten und geplante Strecken fehlen.
- **Vorhaben des Bundes**: die Linien der Straßen- und Schienenprojekte des Bundesverkehrswegeplans 2030 aus dem Projektinformationssystem PRINS des Bundesministeriums für Verkehr (WFS `map.bvwp-projekte.de`, CC BY 4.0). `python3 tools/vorhaben/build.py` lädt sie und schreibt `public/data/vorhaben.json` (1.545 Straßen- und 96 Schienenvorhaben, Abruf 9. Dezember 2026). Planungsstand 2016, sehr frühe Planungsphase: Der Verlauf kann sich geändert haben, die Schienenlinien sind teils schematisch, und der Dienst sagt nicht, ob ein Vorhaben inzwischen im Bau oder fertig ist. Ein Klick auf eine Linie nennt Projekt, Bauziel, Dringlichkeit und verlinkt das Dossier des Ministeriums.

`.github/workflows/daten.yml` erneuert die Arbeitsstellen zweimal täglich und Bahnstrecken und Vorhaben wöchentlich, prüft mit `npm test` und schreibt geänderte Dateien nach `main`.

Was es sonst an amtlichen Quellen gibt (Bahn, Autobahn-Baustellen, Länder) und warum manches fehlt, steht in `docs/recherche/bauprojekte.md`.

## Starkregen und Regenradar

Die Starkregen-Hinweiskarte kommt als Bilder direkt vom Kartendienst des BKG (`sgx.geodatenzentrum.de/wms_starkregen`, Ebenen `tiefe_agw` und `tiefe_extrem`),
sichtbar ab Zoom 12 über den Knopf ≋. Eine Punktabfrage in der Schnittstelle gibt es noch nicht: Die Antworten des Dienstes auf Punktabfragen
(mehrere Werte je Punkt, darunter negative) sind noch nicht verstanden und werden deshalb nicht als Zahl ausgegeben.
Das Regenradar rechnet das Raster des DWD (polarstereografisch, 1 km) im Browser in ein Kartenbild um; die Projektion ist gegen die Eckpunkte geprüft, die Bright Sky nennt.
`docs/recherche/bedarf.md` beschreibt, was Privatleute und Firmen von so einem Angebot brauchen, samt rechtlichen Grenzen.

## Ortsauskunft

Die Seite beginnt mit einer einzigen Frage, „Was ist an deiner Adresse los?“, und einem Suchfeld (dazu Standort-Knopf und Beispielorte). Die Antwort steht oben als „Auf einen Blick“: Wetterwarnung, Regen, Hochwasser, Luft, Umfeld (Zensus, 1 km) und Baustellen im Umkreis, je mit Kurzquelle; Einzelheiten, alle Quellen und die Kreiswerte sind darunter aufklappbar. `v1/ort` liefert dafür den Block `baustellen` (Meldungen des Landes im Umkreis von 1 km für Hamburg, Baden-Württemberg, Berlin; Autobahn-Arbeitsstellen im Umkreis von 3 km bundesweit; für andere Länder steht dort, dass offene Daten fehlen). Die Kartenschalter (Wetterwarnungen, Starkregen, Baustellen, Leitungen, Drehen) liegen im Menü ☰; der Sonnenregler erscheint erst in der Stadtansicht.

Die Seite ist auf eine Frage zugespitzt: Was gilt an dieser Adresse? Eine Adresssuche oder ein Klick in der Stadtansicht öffnet die Ortsauskunft
(Schnittstelle `v1/ort`); der Link `#o-<Breite>,<Länge>` führt wieder dorthin. Grundsätze: nur Sachangaben zum Ort, keine Gesamtnote je Adresse,
keine Aussage über Bewohner, keine Auskunft zur Versicherbarkeit (siehe rechtliche Grenzen in `docs/recherche/bedarf.md`). Koordinaten werden nicht gespeichert;
sie stehen nur im Link, den der Nutzer selbst teilt. Impressum und Datenschutzhinweis fehlen noch und sind vor dem Betrieb unter eigener Domain nötig.
