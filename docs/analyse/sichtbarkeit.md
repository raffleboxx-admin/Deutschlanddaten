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

## Weiter offen

- **Regionalplan Bayern, Baden-Württemberg, Sachsen, Saarland:** nur am Punkt, weil die Daten aus Landesdiensten (WMS) kommen. Auf der Karte ginge das als Rasterbild der Dienste.
- **Landesdienste am Punkt** (Bebauungspläne, Denkmäler, Hochwassergefahr, Altlasten, Boden): ebenfalls nur am Punkt. Als Rasterebene je Land wären sie sichtbar, aber je Land verschieden.
- **Pollenflug und UV** (`live/gesundheit`) **und Waldbrandgefahr** (`live/waldbrand`): nur am Punkt, nicht als Ebene im Reiter „Jetzt“. Die Werte gelten je Wetterregion bzw. Station, nicht je Kreis.
- **Bundestagswahl und Schulstatistik je Kreis:** nur am Punkt. Eine Kreiskarte der Wahl wäre möglich, sie zeigt aber Parteianteile und braucht eine sorgfältige Darstellung.
- **Leihräder, Parkhäuser, Radzählstellen, Verkehrsstärken:** nur Listen am Punkt, auf einzelne Länder oder Städte beschränkt.
