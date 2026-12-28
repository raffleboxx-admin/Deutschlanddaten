# Was im Repo steckt und wo man es auf der Seite sieht

Stand 14. Dezember 2026 (Wunsch des Nutzers: „überprüfe, ob alles auswählbar und sichtbar ist“). Geprüft wurden alle 77 Schnittstellen aus `lib/openapi.js`, die Dateien unter `public/data/` und die Oberfläche (`app.js`, `ort.js`, Menü ☰, Reiter).

## Drei Wege, auf denen Daten auf der Seite erscheinen

1. **Ortsauskunft** (Adresse oder Klick, Reiter „Vor Ort“ und „Für den Bau“): fast alle Schnittstellen am Punkt. Hier fehlte nichts: Jede Schnittstelle wird von `app.js`, `ort.js` oder `bau.html` abgefragt; `live/gesundheit`, `live/waldbrand`, `v1/laden`, `v1/umfeld`, `v1/haltestellen` und `v1/baeume` laufen gebündelt über `v1/ort` oder die Kartenkacheln.
2. **Kreis-Reiter** (Jetzt, Wohnen, Verkehr, Kriminalität, Wirtschaft): Kreisebenen aus `data/ebenen.json` und `data/kreise.json`.
3. **Menü ☰** (Karte ein- und ausblenden): Register `SCH` in `app.js`.

## Befund vor der Änderung

| Daten im Repo | vorher sichtbar | Lücke |
|---|---|---|
| Lebensqualitäts-Index je Kreis (`docs/analyse/lebensqualitaet.csv`) | nur Blog und CSV | nicht als Kreiskarte wählbar |
| INKAR, rund 470 Kennzahlen je Kreis (`data/inkar/`) | nur am Punkt unter „Mehr Zahlen“ | keine Kreiskarte |
| Windenergiegebiete aller Länder (`data/windgebiete/`) | nur am Punkt (Standort-Check) | keine Flächen auf der Karte |
| Regionalplan NRW und Thüringen (`data/regionalplan_nw/`, `_th/`) | nur am Punkt | keine Flächen auf der Karte |
| Wasserschutz- und Überschwemmungsgebiete der BfG-Meldung (`data/wasserschutz_bfg/`) | nur am Punkt | keine Flächen auf der Karte |
| Ladesäulen (`data/laden/`) | nur Zahl und nächste am Punkt | keine Punkte auf der Karte |
| Krankenhäuser (`data/krankenhaeuser.json`) | nur Liste am Punkt | keine Punkte auf der Karte |
| Industriebetriebe nach PRTR (`data/emissionen.json`) | nur Liste am Punkt | keine Punkte auf der Karte |
| Lkw-Parkplätze (`data/lkwparken.json`) | nur Liste am Punkt (Für den Bau) | keine Punkte auf der Karte |
| Erdbeben (`data/erdbeben.json`) | nur Liste am Punkt | keine Punkte auf der Karte |
| Reiter auf dem Handy | – | mit sieben Reitern breiter als der Bildschirm |

## Was am 14. Dezember 2026 geändert wurde (1.139.0)

- Neuer Kreis-Reiter **Lebensqualität**: Index und sechs Bereiche als Kreisebenen `lq`, `lq_arbeit`, `lq_wohnkosten`, `lq_sicherheit`, `lq_nahversorgung`, `lq_nahverkehr`, `lq_internet`; geschrieben von `tools/analyse/lebensqualitaet.py` (`kartenebenen()`), als Setzung gekennzeichnet.
- Neuer Kreis-Reiter **Mehr Kennzahlen**: Auswahlliste aller INKAR-Kennzahlen nach Thema; die Werte einer Kennzahl für alle Kreise lädt `v1/kennzahlen?kuerzel=…&alle_kreise=ja` beim ersten Wählen (`ikWahl()` in `app.js`).
- Neue Schnittstelle **`v1/karte`** (`lib/karte.js`, Register `EBENEN`): Flächen und Punkte im Kartenausschnitt als GeoJSON.
- Menü ☰, neuer Abschnitt „Flächen und Einrichtungen“: Register `KE` in `app.js` mit acht Ebenen, anfangs ausgeschaltet. Sie laden beim Verschieben der Karte für den Ausschnitt, auf ein Raster von 0,25 Grad gerundet, damit der Cache greift. Antippen zeigt Einzelheiten mit Quelle.
  - Windenergiegebiete: ab Zoom 8
  - Regionalplan NRW und Thüringen, Wasserschutz- und Überschwemmungsgebiete: ab Zoom 10
  - Ladesäulen: ab Zoom 11
  - Krankenhäuser, Industriebetriebe, Lkw-Parkplätze, Erdbeben: ganz Deutschland
- Auf dem Handy rollen die Reiter waagerecht, der gewählte Reiter rückt in die Mitte.

## Länderkarten als Bildebene (14. Dezember 2026, 1.140.0)

- Neue Schnittstelle **`v1/wms`** (`lib/wmskarte.js`, Register `DIENSTE` und `THEMEN`): reicht Kartenbilder der Länder als Kacheln weiter (WMS GetMap oder ArcGIS export, Web-Mercator, 256 Bildpunkte, Tagescache). Nur Dienste aus dem Register, frei sind nur z, x, y. Liefert ein Dienst kein Bild, kommt eine leere Kachel (Kopf `x-kachel` nennt den Grund). Dazu Legenden (`legende=<Nummer der Ebene>`).
- 45 Dienste in fünf Themen, dieselben wie in den Punktabfragen, mit deren Quelle und Lizenz:
  - Regionalplan: Bayern, Baden-Württemberg, Sachsen (fünf Themendienste), Saarland
  - Hochwasser und Wasserschutz: BY, NW (nur Überschwemmungsgebiete), RP, SL, TH, BE, BB, NI, HE, SN
  - Straßenlärm 2022 (Lden): NW, BY, NI, HE, SN, BB, TH, BE
  - Georisiken und Bergbau: BY, BW, NW (Erdbebenzonen), SL, BB, SN
  - Bodenrichtwerte (mit Werten beschriftet): NW, BB, SN, ST
- Zoomstufen je Dienst aus den Maßstabsgrenzen der Dienstbeschreibung (`MaxScaleDenominator`, ArcGIS `minScale`); darunter zeichnen die Dienste nichts. Geprüft am 14. Dezember 2026 mit Kachelabrufen an zwei bis fünf Orten je Land.
- Menü ☰, Abschnitt „Karten der Länder“: Register `LT` in `app.js`, anfangs aus; die Quellen erst beim Einschalten (`wmsAn()`), Ebenen unter der Beschriftung der Grundkarte, Deckkraft 0,78. „Legende der Länderkarten“ zeigt für die eingeschalteten Themen die Legenden der Länder im Ausschnitt (`wmsLegende()`). Antippen öffnet wie bisher die Ortsauskunft mit den Angaben am Punkt.
- Nicht aufgenommen: Wasserschutzgebiete NRW (nur nicht kommerziell), Bodenrichtwerte Rheinland-Pfalz (der Dienst schreibt einen Schriftzug in jedes Bild, auf der Karte stünde er in jeder Kachel). Bekannte Schwäche: Beschriftungen der Dienste können am Kachelrand abgeschnitten sein.

## Bebauungspläne und Denkmäler als Bildebene (14. Dezember 2026, 1.141.0)

- `v1/wms` hat zwei weitere Themen, zusammen jetzt 84 Dienste:
  - Bebauungspläne: Hamburg, Berlin, Brandenburg, Baden-Württemberg (ohne Regierungsbezirk Stuttgart), Thüringen, Mecklenburg-Vorpommern, Schleswig-Holstein; dazu Frankfurt am Main, Dresden, Landkreise Fulda und Amberg-Sulzbach und 18 Kreise und Gemeinden in Südhessen (WMS zum WFS der Punktabfrage)
  - Denkmäler: Hamburg (Bau- und Bodendenkmale), Berlin, Hessen, Brandenburg (Bodendenkmale), Nordrhein-Westfalen, Baden-Württemberg (Bau- und Kunstdenkmalpflege), Saarland, Bremen, Rostock
- Dienste von Kreisen und Städten tragen den Kreis- oder Gemeindeschlüssel; ihre Ausdehnung steht in `KREIS` in `lib/wmskarte.js`.
- Neues Feld `hell`: Untergrenze der Helligkeit (`raster-brightness-min`) für Dienste mit schwarzen Linien, die auf der dunklen Grundkarte sonst kaum zu sehen sind (Südhessen, Bebauungspläne und Regionalplan Baden-Württemberg, Überschwemmungsgebiete Thüringen).
- Der Denkmaldienst Brandenburg kennt Web-Mercator nicht und wird in EPSG:4326 abgefragt.
- Nicht aufgenommen: Bebauungspläne Nordosthessen und Denkmäler Sachsen-Anhalt (nur nicht kommerziell).

## Weiter offen

- **Weitere Landesdienste am Punkt** (Altlasten, Boden, Grundwasser, Erdwärme): weiter nur am Punkt. Bebauungspläne aus Nordrhein-Westfalen und Rheinland-Pfalz (nur OGC-API bzw. Register ohne Kartenbild), Freiburg (kein WMS gefunden), Denkmäler aus Schleswig-Holstein (Datei, wäre eine Ebene für `v1/karte`) und Niedersachsen (kein WMS gefunden) sind ebenfalls nur am Punkt. Als Bildebene ginge es wie bei den fünf Themen unten (Eintrag in `DIENSTE` in `lib/wmskarte.js`, Thema in `THEMEN` und `LT`).
- **Regionalplan Rheinland-Pfalz, Bodenrichtwerte Rheinland-Pfalz, Wasserschutzgebiete NRW:** nicht als Bildebene (siehe unten).
- **Pollenflug und UV** (`live/gesundheit`) **und Waldbrandgefahr** (`live/waldbrand`): nur am Punkt, nicht als Ebene im Reiter „Jetzt“. Die Werte gelten je Wetterregion bzw. Station, nicht je Kreis.
- **Bundestagswahl und Schulstatistik je Kreis:** nur am Punkt. Eine Kreiskarte der Wahl wäre möglich, sie zeigt aber Parteianteile und braucht eine sorgfältige Darstellung.
- **Leihräder, Parkhäuser, Radzählstellen, Verkehrsstärken:** nur Listen am Punkt, auf einzelne Länder oder Städte beschränkt.

## Prüfung nach vier Grundsätzen (16. Dezember 2026)

Wunsch des Nutzers: „Die Sichtbarkeit kann so nicht bleiben“, geprüft werden soll nach den vier Kunstgriffen aus einem Beitrag über die Arbeit mit KI („Gleiches Cockpit, völlig anderes Rennen“). Umsetzung:

1. **Verzehnfachung statt Kosmetik.** Gemessen werden Zeit bis zur Antwort, Scrollweg bis zur Antwort, Zahl der nicht erfüllten Prüfpunkte und Fragen ohne erkennbare Antwort. Das Ziel ist jeweils ein Zehntel, nicht ein paar Prozent; ein Ziel von einem Zehntel lässt sich nicht mit kleinen Korrekturen erreichen, sondern nur mit einem anderen Aufbau.
2. **Feindseliger Richter.** Bildschirmfotos und Messwerte gehen an ein frisches Modell ohne Vorwissen, am besten anderer Herkunft, mit der Rolle eines strengen Richters (`tools/pruefung/richter.md`). Es lobt nicht und schlägt nichts vor, es sucht Brüche, unbelegte Aussagen und blinde Flecken. Ergebnis unverändert in `sichtbarkeit-richter.md`.
3. **Eindeutige Prüfpunkte statt Stilwünsche.** Zehn Prüfpunkte P1 bis P10 mit festen Schwellen im Register `PRUEFPUNKTE` in `tools/pruefung/sichtbarkeit.mjs`, nur Ja oder Nein. Der Richter gibt zuerst in eigenen Worten das Ziel und seine drei Annahmen wieder, damit Missverständnisse vor der Prüfung auffallen.
4. **Der Gabelstapler im Fitnessstudio.** Die KI misst, sammelt und prüft; die Schlussfolgerung schreibt der Nutzer. `sichtbarkeit-pruefung.md` endet deshalb mit einem leeren Abschnitt „Entscheidung“. Eindeutige Fehler (ein Prüfpunkt ist Nein, die Ursache ist klar) behebt die KI; Änderungen am Aufbau der Seite, die das Zehntel-Ziel verlangt, legt sie als Möglichkeiten vor.

Ablauf:

- `node tools/pruefung/sichtbarkeit.mjs [--url …] [--bilder <Ordner>] [--nur <Teil der Frage>]` prüft die 20 Beispielsuchen der Seite (`THEMEN` in `public/app/suche.js`) und zwei Adressen auf dem Rechner (1440 × 900) und dem iPhone 13 gegen die Produktion.
- Die Prüfung schreibt `sichtbarkeit-pruefung.md` (erzeugt, mit Vergleich zum letzten Lauf) und `sichtbarkeit-pruefung.json`. Die Bildschirmfotos (nur erster Bildschirm) legt sie im Ordner `--bilder` ab, sie werden nicht eingecheckt.
- Danach die Fotos mit `tools/pruefung/richter.md` einem frischen Modell geben.
- Eine neue Beispielsuche in `THEMEN` wird automatisch mitgeprüft.
- Nach Änderungen an der Oberfläche erneut laufen lassen. Ein Lauf dauert etwa zehn Minuten und braucht Playwright, deshalb läuft er nicht im Daten-Workflow.

### Erster Lauf, 16. Dezember 2026

- Messung (`sichtbarkeit-pruefung.md`): Antwort im Median nach 7,2 s (Ziel 0,7 s), 102 Prüfpunkte mit Nein, 6 von 44 Prüfungen ohne erkennbare Antwort. Alle 44 verfehlen 3 s. Auf dem Handy zeigt die Karte nach der Suche nur 7 bis 18 % des Bildschirms.
- Zeit einer Suche bei warmem Zwischenspeicher („Glasfaser in Erfurt“): 0,4 s Photon (vom Browser aus blockiert), 0,35 s eigene Adresssuche, dann 1,25 s Warten auf `v1/ort`. Die gefragte Zahl (`v1/breitband`) wäre schon nach 0,4 s da. Kalt dauert dasselbe bis 7 s.
- Richter (`sichtbarkeit-richter.md`): zehn Befunde. Die meisten haben dieselbe Ursache: Der Fokus schiebt einen ganzen Abschnitt nach oben, nicht die gefragte Zahl. So steht Bauwetter vor Grundwasser, Bebauungsplan und Tiefbau, Bodenrichtwert und Grundstücksmarkt vor dem Hebesatz, Supermarkt vor der Kita, „Luft“ statt Pollen und Gigabit statt Glasfaser.
- Sofort behoben (1.164.0), weil Nein und Ursache eindeutig waren:
  - Straße als „markiert“ gemeldet, obwohl nach keiner gefragt wurde (`strGefragt()` in `app.js`).
  - Abschnitt „Mehr Zahlen“ blieb im Fokus zugeklappt; jetzt offen, das Suchfeld ist mit dem Wortstamm der Frage vorbelegt (`fokStamm()`, `kzVorbelegen()`).
  - Knöpfe unter 44 px auf dem Handy.
  - Bauwetter: Temperaturen gerundet, dadurch passte die Marke „unter 5 °C“ scheinbar nicht; jetzt eine Nachkommastelle.
  - Kasten „Woher die Zahlen kommen“ auf Wunsch des Nutzers auf die Seite Datenlage verlegt.

**Möglichkeiten für das Zehntel-Ziel** (Vorlage, entschieden wird im Abschnitt „Entscheidung“ von `sichtbarkeit-pruefung.md`):

| | Möglichkeit | erwartete Wirkung | Aufwand |
|---|---|---|---|
| A | **Antwortzeile je Thema:** Jedes Suchthema bekommt eine eigene erste Zeile aus genau seiner Schnittstelle (Hebesatz, Grundwasserstand, Bebauungsplan, Kita, Pollen, Glasfaser, Tiefbau-Ausschreibungen), ausdrücklich „nicht vorhanden“, wenn es sie hier nicht gibt. Der Abschnitt folgt darunter. | trifft die Befunde 1 bis 7 des Richters, Antwort nach etwa 0,4 s statt nach `v1/ort` | mittel: ein Register je Thema (Schnittstelle, Feld, Satz) |
| B | **Photon nicht zuerst fragen**, gleich die eigene Adresssuche | spart je Suche rund 0,4 s | klein |
| C | **Handy: Karte und Antwort teilen den Bildschirm** (Karte fest oben 40 %, Antwort darunter, Titelzeile kleiner) | P6 von 22 Nein auf 0 | mittel |
| D | **Häufige Fragen vorrechnen** (Gemeinde- und Kreiswerte als Datei, die der Browser sofort liest) | Antwort unter 0,3 s für Gemeindethemen | mittel bis groß |
| E | Legende je Fokus auf dem Handy (was die Farben bedeuten) | Befund 9 | klein |

Erst A, B und C zusammen kommen in die Nähe des Zehntels. Einzelne Korrekturen tun das nicht.

### Umgesetzt: A, B und C (1.165.0, 16. Dezember 2026)

Entscheidung des Nutzers: „Antwortzeilen, eigene Adresssuche und Handy-Aufteilung umsetzen“.

- **A Antwortzeile je Thema:** `public/app/antwort.js`, Register `ANTWORT` mit einem Eintrag je Suchthema aus `THEMEN`. Jeder Eintrag nennt die Schnittstelle (je nach Wort der Frage eine andere, z. B. Grundwasser, Altlasten oder Boden; Gewerk bei Ausschreibungen; Kita, Apotheke oder Supermarkt) und baut einen Satz mit Kürzel und Verweis auf `quellen.html`. Gibt es den Wert hier nicht, steht das ausdrücklich da.
  - Die Zeile steht in `#antw` über dem Fokuskasten. `antwortZeigen()` in `app.js` startet sie in `loadOrt()` gleich nach `vorab()`; sie wartet nicht auf `v1/ort`.
  - Nur Hochwasser, Luft und Baustellen lesen aus dem Gesamtpaket (`ort: true`), weil deren Werte nur dort am Punkt zugeschnitten sind.
  - Die Frage zählt nur, wenn ihr Thema zum Fokus passt. Bei einem Fokus über eine Zeile der Kurzliste gilt der Standard des Themas.
- **B Eigene Adresssuche zuerst:** `ortsuche()` in `app.js` und `vergleich.js` fragt zuerst `api/v1/adresse`. Photon unmittelbar nur, wenn die eigene Suche ausfällt.
- **C Handy:** Bei gewähltem Ort (`.app.adr`) bleibt die Karte oben stehen, mit 44 % der Höhe (`position: sticky`). Reiterleiste, Sonnenregler und Kennzahlknöpfe sind dann ausgeblendet, der Ortsname ist kleiner. Die Karte wird nach dem Wechsel neu vermessen (`map.resize()` in `ruhigNeu()`).
- Lokal gemessen (Playwright, mit Umweg über die Produktion): Die Antwortzeile steht nach 0,8 bis 3 s, auch bevor die übrige Ortsauskunft geladen ist. Der neue Lauf der Prüfung gegen die Produktion steht in `sichtbarkeit-pruefung.md` (Spalte „letzter Lauf“).

### Dritter Lauf nach A, B, C (1.165.1, 16. Dezember 2026)

| Kennzahl | erster Lauf (1.163.0) | nach A, B, C (1.165.1) | Ziel (ein Zehntel des ersten Laufs) |
|---|---|---|---|
| Zeit bis zur Antwort, Median | 7,2 s | 2,5 s | 0,7 s |
| Nicht erfüllte Prüfpunkte | 102 | 15 | 10 |
| Fragen ohne erkennbare Antwort | 6 | 0 | 0 |
| Antwort nicht auf dem ersten Bildschirm (P1) | 4 | 0 | 0 |
| Karte auf dem Handy unter 25 % (P6) | 22 | 2 | 0 |

- Der erste Lauf maß mit vier Seiten gleichzeitig, der dritte mit zwei. Vier Seiten teilen sich die Rechenzeit der 3D-Karte und machen die Zeiten länger; einzeln gemessen stand „Glasfaser in Erfurt“ nach 1,7 s (Rechner) und 2,1 s (iPhone). Der Vergleich der Zeiten ist deshalb nur ungefähr. Die Prüfpunkte hängen davon kaum ab.
- Rest: 11 Prüfungen über 3 s (vor allem Adressen ohne Thema, Bebauungsplan, Baustellen), 2 mit zu wenig Karte auf dem Handy (Hinweiskästen verdecken sie), 2 mit gemeldeter Straße in Wilhelmsburg. Ursache dort: Die Adresssuche fand zuerst die Autobahn-Anschlussstelle „Hamburg-Wilhelmsburg“. Behoben in 1.165.2: Verkehrspunkte (Anschlussstellen, Haltestellen) rücken hinter Orte und gelten nicht als Straße (`STRASSENART`, `verkehrspunkt()` in `app.js`).
- Das Zehntel bei der Zeit (0,7 s) erreicht die Seite so nicht: Allein die Adresssuche dauert rund 0,35 s, die schnellsten Schnittstellen 0,1 bis 0,4 s. Möglichkeit D (Gemeindewerte vorrechnen) und ein Vorabruf beim Tippen wären die nächsten Schritte; entschieden ist das nicht.

### Vierter Lauf (1.173.1, 18. Dezember 2026)

29 Fragen (neu: Rechenzentrum, Fahrraddiebstahl, Aufzug, Luftbild) × 2 Geräte: Median 3 s (zuvor 2,5 s), 32 Nein (zuvor 15), davon 26 bei P2 (Antwort nach mehr als 3 s, meist 3,0 bis 3,9 s), 3 bei P6 (Karte unter 25 % auf dem iPhone: Baustellen München, Bebauungsplan Frankfurt, Miete Altona), 1 bei P5. Urteil des Richters in `sichtbarkeit-richter.md`.

Danach behoben (1.173.2), weil die Ursache eindeutig war:
- Antwortzeile und Abschnitte fragten mit verschieden gerundeten Koordinaten (5 und 4 Nachkommastellen) und nannten deshalb verschiedene Zahlen (Unfälle am Alexanderplatz 175 und 172, Schule 650 m und 648 m). Jetzt überall 4 Nachkommastellen wie `v1/ort`.
- Gewerbeflächen im interkommunalen Industriepark Elsbachtal standen je Gemeinde einmal in der Börse und wurden doppelt gezählt (Grevenbroich 16 statt 11). `imUmkreis()` in `lib/angebote.js` fasst gleiche Flächen derselben Quelle zusammen.
- Legende im Fokus „Baustellen“ sagte „keine eigene Kartenebene“, obwohl die Baustellenpunkte eingeschaltet werden.
- Solar: „kein geprüfter Ausschluss“ neben einem Trinkwasserschutzgebiet; der Satz nennt jetzt Wasserschutz- und Überschwemmungsgebiete als „zu beachten“.
- Aufzüge und Fahrraddiebstahl laden erst nach der Antwort (1,8 s später) und nur, wo sinnvoll (Berlin; Aufzüge nicht mehr nach einer Antwort „nicht eingerichtet“), damit sie den Aufbau nicht bremsen.

Offen und Entscheidung des Nutzers: Legenden für Themen ohne eigene Kartenebene (Gemeinde, Wetter, Pollen, Ausschreibungen), Ort bei bloßen Stadtnamen (Freiburg: Pin am Stadtrand), Fachwörter (Flurabstand, Flächenkulisse, § 34 BauGB), Aufzüge erst nach Einrichtung des DB-Zugangs.

Auf Wunsch des Nutzers („Na dann weiter beheben“, 18. Dezember 2026) auch die übrigen Befunde des Richters angegangen (1.174.0):
- Ortssuche: Steht eine Verwaltungsgrenze vor der gleichnamigen Stadt, kommt die Stadt nach vorn (`stadtZuerst()` in `functions/api/v1/adresse.js`; Freiburg → Freiburg im Breisgau).
- Kartenlegende: Jedes Suchthema hat einen Eintrag in `FK`; Themen ohne eigene Ebene sagen mit `leg`, wofür die Zahl gilt (Gemeinde, Kreis, Vorhersageregion, Wahlkreis am Punkt, Planungsraum).
- Hochwasser: Antwortzeile aus `v1/standort` (Gefahrenfläche und Wassertiefe am Punkt) statt des nächsten Pegels.
- Fachwörter erklärt: Flurabstand, § 34 und § 35 BauGB, Hebesatz, Flächenkulisse, Gigabit über Kabel oder Glasfaser, Bauwetter als Zahl von Tagen.
- Vergleichstabelle Bodenrichtwert: Zeile heißt „Durchschnitt der Kaufpreise für Bauland (kein Bodenrichtwert)“, „Hier“ leer statt „unten“.
- Lärm: Hinweis an der Straße erklärt, warum der Wert am Punkt höher sein kann.
Offen: Antwortzeit unter 3 s (P2), Kartenanteil auf dem iPhone bei großen Legenden (P6), Aufzüge bis zum DB-Zugang, Ladebalken „wird zusammengestellt“ neben fertiger Antwort.

## Lauf vom 21. Dezember 2026 (1.187.0)

- **Messung:** 60 Prüfungen, Median 2,4 s bis zur Antwort, 17 Prüfpunkte nicht erfüllt (letzter Lauf: 3 s, 32).
  - Ein erster Lauf mit drei Seiten gleichzeitig ergab 4,2 s und 62. Die Messung hängt also von der Last ab; verglichen wird nur bei gleicher Zahl paralleler Seiten (zwei).
  - Der zweite Lauf traf schon gefüllte Zwischenspeicher.
- **Langsamer erster Abruf:** Ein Ort, der noch nicht im Zwischenspeicher liegt, braucht in `v1/ort` bis zu rund 6 s. Lokal gemessen: Die Abfrage der DWD-Warnungen am Punkt dauerte rund 3,8 s. Offen.
- **Urteil der Richterin** steht unverändert in `sichtbarkeit-richter.md`.
- **Danach behoben (1.187.1), weil eindeutig Fehler:**
  - Die Gitterzelle ist jetzt gelb statt weiß; weiß bleibt der gewählte Kreis. Die Legende hatte den Kreis als „Gitterzelle“ bezeichnet.
  - Im Vergleich steht „nur für den Kreis“ statt „–“, wenn es keinen Wert am Ort gibt (Bodenrichtwert Mainz).
  - Die Antwortzeile zu Gebäuden sagt „Quadrat von 300 m“ wie der Abschnitt.
  - Wohnbau und Aufzüge sprechen ohne Fachwörter („in den offenen Daten des Landes“ statt „im Dienst“).
  - Die Prüfung erkennt Fehlanzeigen mit „kein“ und „nicht offen“; bisher galt die Wohnbau-Antwort fälschlich als fehlend.
- **Auf Wahl des Nutzers behoben (1.188.0):** Fokuskasten zeigt nur noch die Blöcke des gesuchten Themas, der Rest auf Knopfdruck (Register `FKH`, Einzelheiten in `docs/ortsauskunft.md`).
- **Auf Wahl des Nutzers behoben (1.189.0):** Flächen ohne Farbschlüssel: Kreisfärbung im Fokus ausgeblendet (sie war die olivfarbene Fläche), Farbschlüssel für die Solar-Flächenkulisse, Zeichenerklärung der Länderkarten im Kasten „Auf der Karte“.
- **Auf Wahl des Nutzers behoben (1.191.0):** Legenden passend: Jede Ebene im Kasten „Auf der Karte“ sagt, ob sie im Ausschnitt etwas zeigt; Infrastruktur-Leitungen im Fokus aus (außer Rechenzentrum, Solar); weiße Kreislinie erklärt; Farben der Einrichtungen bei „In der Nähe“; Hinweis bei Grundwasser. Dabei gesehen: Bei einer Stadt ohne genaue Adresse (Leipzig, Mainz, Potsdam) bleibt die Karte bei Zoomstufe 10,5; die Legende sagt jetzt „erst beim Hineinzoomen sichtbar“. Das gehört zum offenen Punkt „Stadtfrage“.
- **Auf Wahl des Nutzers behoben (1.194.0):** Stadtfrage: Bei einer Stadt ohne Adresse sagt die Antwort, dass sie für die Ortsmitte gilt, und die Karte zoomt dorthin (Zoomstufe 14), außer bei Themen, die ohnehin für die ganze Gemeinde gelten. Stadtsummen gibt es noch nicht.
- **Auf Wahl des Nutzers behoben (1.195.0):** Hebesatz mit Vergleich: Median der Gemeinden im Kreis, im Land und in Deutschland und nach Einwohnern gewichtetes Mittel, selbst gerechnet (`docs/daten.md`).
- **Auf Wahl des Nutzers behoben (1.197.0):** Fachwörter bei Solar und Rechenzentrum: „Zelle“, „Flächenkulisse“, „EEG“, „kein geprüfter Ausschluss“ und „nicht offen“ sind durch ausgeschriebene Sätze ersetzt (`ergebnis_text` in `lib/solarflaeche.js`, Antwortzeilen, Abschnitte, Name der Kartenebene).
- **Offen aus diesem Lauf:** nichts mehr; alle Befunde der Richterin vom 21. Dezember sind behoben (Stadtsummen und der langsame erste Abruf bleiben als eigene Punkte offen). Der nächste Lauf der Richterin prüft, ob die Änderungen tragen.

## Lauf vom 28. Dezember 2026 (1.197.5), im Wochenlauf

- **Erster Versuch (1.197.3):** Median 3,3 s, 65 nicht erfüllte Prüfpunkte, neun Fragen ohne Antwort. Ursache: `live/baustellen` wartete ohne Zeitgrenze auf eine Quelle, die nicht antwortete; `v1/ort` brauchte dadurch rund 39 s für jeden Ort. Behoben in 1.197.4 (Zeitgrenze sechs Sekunden) und 1.197.5 (Ausfall zehn Minuten gemerkt).
- **Messung danach:** 60 Prüfungen, Median 2,5 s (21.12.: 2,4 s), 32 nicht erfüllte Prüfpunkte (21.12.: 17), eine Frage ohne Antwort (Wohnbau Rieseby auf dem iPhone).
  - 14-mal Antwort später als 3 s, 14-mal auf dem iPhone weniger als ein Viertel Karte, viermal keine Antwort auf dem ersten Bildschirm (Grundwasser Wilhelmsburg und Wohnbau Rieseby auf dem iPhone, Aufzug Hamburg Hauptbahnhof auf beiden Geräten).
  - Die Messung lief aus den USA; Hamburg, Bremen, Nordrhein-Westfalen und Niedersachsen sperren von dort seit 24.12. offenbar Zugriffe. Die Hamburger Beispiele sind deshalb nicht mit dem 21.12. vergleichbar.
- **Urteil der Richterin** steht unverändert in `sichtbarkeit-richter.md` (Lauf vom 28. Dezember).
- **Danach behoben (1.197.6), weil eindeutig Fehler:**
  - Die Wohnbau-Antwort machte aus einem Dienst, der nicht antwortet, die Aussage „kein Bebauungsplan“. Jetzt steht dort „Der Dienst des Landes antwortet gerade nicht, also ungeprüft“; der Flächennutzungsplan wird immer genannt.
  - Legende: bei Unfällen „Weiß gestrichelt: der Umkreis“ statt „der Kreis“; bei der Miete „gelb umrandete Zelle“ wie in der Legende; „rechts“ heißt jetzt „in der Auskunft“, weil sie auf dem Handy unten steht.
- **Offen zur Entscheidung des Nutzers** (Befunde der Richterin vom 28.12., Nummern wie im Urteil):
  - 1: Die Messung zählt eine fremde Zahl als Antwort (Grundwasser Wilhelmsburg: Bauwetter-Tabelle). Die Prüfung selbst muss strenger werden.
  - 3: „Keine Hochwasser-Gefahrenfläche“ gilt nur am Punkt; in Passau steht die Nadel am Ufer.
  - 4: Fragen nach einem Ort bekommen den Wert eines Punktes; der Hinweis seit 1.194.0 ist zu klein und fehlt bei Stadtteilen (Altona, Bergedorf, Sachsenhausen).
  - 5: Die Karte zeigt bei mehreren Themen nichts zum Thema.
  - 6: Auf dem Handy verdeckt die Legende die Karte.
  - 7 (Rest): zwei Zahlen für dieselbe Sache (Abfahrten in Bergedorf, Ausschreibungen Hannover, 650 m gegen 648 m).
  - 8: Im Fokuskasten steht bei Bebauungsplan und Grundwasser weiter Fremdes (Bauwetter, Bauaufträge), wenn der eigene Teil nicht lädt.
  - 9 und 10: Solar-Antwort zu lang und für Laien widersprüchlich; Quellenkürzel wie „Land“ oder „Vorprüfung“ sagen nichts.
