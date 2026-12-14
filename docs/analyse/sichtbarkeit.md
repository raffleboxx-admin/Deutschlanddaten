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
