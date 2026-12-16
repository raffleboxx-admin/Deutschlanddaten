# Prüfung der Sichtbarkeit (erzeugt)

Erzeugt mit `node tools/pruefung/sichtbarkeit.mjs` am 2026-12-16 gegen https://lagebild-dah.pages.dev; 44 Prüfungen (22 Fragen × Rechner und iPhone 13) in 268 s. Methode und Grundsätze: `docs/analyse/sichtbarkeit.md`. Nicht von Hand ändern.

## Verzehnfachung: Ausgangswert und Ziel

| Kennzahl | jetzt | Ziel (ein Zehntel) |
|---|---|---|
| Zeit bis zur Antwort, Median | 7,2 s | 0,7 s |
| Scrollweg bis zur Antwort, Median | 0 px | 0 px |
| Nicht erfüllte Prüfpunkte | 102 | 10 |
| Fragen ohne erkennbare Antwort | 6 | 0 |

## Prüfpunkte (nur Ja oder Nein)

| Punkt | Frage | Nein | geprüft |
|---|---|---|---|
| P1 | Die Antwort (erste Zahl oder ausdrückliche Fehlanzeige) steht ohne Scrollen auf dem ersten Bildschirm. | 4 | 44 |
| P2 | Die Antwort steht spätestens 3 s nach dem Absenden da. | 44 | 44 |
| P3 | Der gefundene Ort passt zur Frage (jedes Ortswort der Frage steht im Suchfeld oder in der Überschrift). | 8 | 44 |
| P4 | An der Antwort steht eine Quelle (Verweis „Quelle“ oder Kürzel). | 0 | 44 |
| P5 | Auf der Karte steht sichtbar, welches Thema gezeigt wird (Fokus-Hinweis im Bild). | 0 | 40 |
| P6 | Mindestens 25 % des Bildschirms zeigen Karte. | 22 | 44 |
| P7 | Keine Überbreite (nichts ragt seitlich aus dem Bildschirm). | 0 | 44 |
| P8 | Keine Skriptfehler und keine Rohwerte (undefined, NaN, null, [object) im Text. | 0 | 44 |
| P9 | Knöpfe im Antwortbereich sind mindestens 44 px hoch (nur Handy). | 20 | 22 |
| P10 | Keine Straße als „markiert“ gemeldet, wenn nach keiner Straße gefragt wurde. | 4 | 44 |

## Ergebnis je Frage und Gerät

| Frage | Gerät | Antwort nach | Scrollweg | Karte | P1 | P2 | P3 | P4 | P5 | P6 | P7 | P8 | P9 | P10 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Schulen in Leipzig | Rechner | 6 s | 0 px | 57 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Schulen in Leipzig | iPhone 13 | 6,1 s | 0 px | 18 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| Bodenrichtwert Mainz | Rechner | 7,7 s | 0 px | 57 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Bodenrichtwert Mainz | iPhone 13 | 4,9 s | 0 px | 18 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| Wie laut ist es in der Kastanienallee Berlin? | Rechner | 8,4 s | 0 px | 57 % | ✓ | ✗ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Wie laut ist es in der Kastanienallee Berlin? | iPhone 13 | 5,6 s | 0 px | 14 % | ✓ | ✗ | ✗ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| Glasfaser in Erfurt | Rechner | 6,9 s | 0 px | 56 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Glasfaser in Erfurt | iPhone 13 | 5,8 s | 0 px | 17 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| Hebesatz Gewerbesteuer Köln | Rechner | 5,6 s | 0 px | 59 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Hebesatz Gewerbesteuer Köln | iPhone 13 | 6,4 s | 0 px | 18 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| Wie heizen die Häuser in Freiburg? | Rechner | 7,3 s | 0 px | 59 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Wie heizen die Häuser in Freiburg? | iPhone 13 | 7,1 s | 0 px | 17 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| Arbeitslosigkeit in Gelsenkirchen | Rechner | keine | – px | 59 % | ✗ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Arbeitslosigkeit in Gelsenkirchen | iPhone 13 | keine | – px | 17 % | ✗ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| Miete in Hamburg-Altona | Rechner | 7,4 s | 0 px | 53 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✗ |
| Miete in Hamburg-Altona | iPhone 13 | 6,3 s | 0 px | 7 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✗ |
| Wetterwarnung Dresden | Rechner | 7,1 s | 0 px | 59 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Wetterwarnung Dresden | iPhone 13 | 8,9 s | 0 px | 17 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| Hochwasser Passau | Rechner | 7 s | 0 px | 56 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Hochwasser Passau | iPhone 13 | 5,6 s | 0 px | 17 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| Pollenflug in Stuttgart | Rechner | 7,3 s | 0 px | 59 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Pollenflug in Stuttgart | iPhone 13 | 7,2 s | 0 px | 18 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| Unfälle am Alexanderplatz | Rechner | 5,3 s | 0 px | 57 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Unfälle am Alexanderplatz | iPhone 13 | 6,9 s | 0 px | 13 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| Wie gut ist Bergedorf angebunden? | Rechner | 7,8 s | 0 px | 57 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Wie gut ist Bergedorf angebunden? | iPhone 13 | 5,3 s | 0 px | 17 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| Kita in der Nähe Potsdam | Rechner | 5,5 s | 0 px | 56 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Kita in der Nähe Potsdam | iPhone 13 | 5,8 s | 0 px | 18 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| Ausschreibungen Tiefbau Hannover | Rechner | 7,4 s | 0 px | 59 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Ausschreibungen Tiefbau Hannover | iPhone 13 | 9 s | 0 px | 17 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| Bauwetter Rostock | Rechner | 13,4 s | 0 px | 59 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Bauwetter Rostock | iPhone 13 | 14,1 s | 0 px | 18 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| Grundwasser Hamburg-Wilhelmsburg | Rechner | 12,2 s | 0 px | 56 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✗ |
| Grundwasser Hamburg-Wilhelmsburg | iPhone 13 | 8,2 s | 0 px | 8 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✗ |
| Bebauungsplan Frankfurt Sachsenhausen | Rechner | 11,1 s | 0 px | 55 % | ✓ | ✗ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Bebauungsplan Frankfurt Sachsenhausen | iPhone 13 | 7,7 s | 0 px | 11 % | ✓ | ✗ | ✗ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| Gewerbeflächen in Grevenbroich | Rechner | keine | 0 px | 56 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Gewerbeflächen in Grevenbroich | iPhone 13 | keine | 0 px | 16 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Baustellen in München | Rechner | 7,2 s | 0 px | 40 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Baustellen in München | iPhone 13 | 8,9 s | 0 px | 17 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| Marienplatz 1, München | Rechner | keine | – px | 53 % | ✗ | ✗ | ✗ | ✓ | – | ✓ | ✓ | ✓ | – | ✓ |
| Marienplatz 1, München | iPhone 13 | keine | – px | 14 % | ✗ | ✗ | ✗ | ✓ | – | ✗ | ✓ | ✓ | ✓ | ✓ |
| Bahnhofstraße 10, Kleve | Rechner | 7,6 s | 0 px | 53 % | ✓ | ✗ | ✗ | ✓ | – | ✓ | ✓ | ✓ | – | ✓ |
| Bahnhofstraße 10, Kleve | iPhone 13 | 6 s | 0 px | 14 % | ✓ | ✗ | ✗ | ✓ | – | ✗ | ✓ | ✓ | ✗ | ✓ |

## Erste Antwort, wie die Prüfung sie gefunden hat

- Schulen in Leipzig: „Grundschule bis 1 kmHier: jede Schulart (OpenStreetMap)nächste Schule 648 m92,6 %73,8 %“ (Ort: Leipzig)
- Bodenrichtwert Mainz: „Durchschnittlicher Kaufwert für Baulandunten1.329 €/m²225 €/m²“ (Ort: Mainz)
- Wie laut ist es in der Kastanienallee Berlin?: „Straßenlärm auf Kastanienallee, an 5 Stellen der Fahrbahn im Abstand von rund 80 m: über 24 Stunden (LDEN: Abend und Nacht zählen stärker) 64 bis 69 dB(A), nach“ (Ort: Kastanienallee)
- Glasfaser in Erfurt: „Haushalte mit mindestens 1.000 Mbit/sHier: 100-m-Zelle100 %74,3 %78,3 %“ (Ort: Erfurt)
- Hebesatz Gewerbesteuer Köln: „3.550 € je m² · MI, Der Bodenrichtwert bezieht sich auf eine Bebauung mit ausgebautem Dachgeschoss. · baureifes Land · GFZ 3,3“ (Ort: Köln)
- Wie heizen die Häuser in Freiburg?: „Im Umkreis von rund 150 m stehen laut Zensus 2022 keine Gebäude mit Wohnraum, oder die Zahlen sind geheim gehalten.“ (Ort: Freiburg)
- Arbeitslosigkeit in Gelsenkirchen: keine (Ort: Gelsenkirchen)
- Miete in Hamburg-Altona: „NettokaltmieteHier: 1-km-Zelle10,5 €/m²9,2 €/m²7,3 €/m²“ (Ort: Hamburg-Altona, Paul-Nevermann-Platz)
- Wetterwarnung Dresden: „heute vormittags: keine Gefährdung“ (Ort: Dresden)
- Hochwasser Passau: „Kein Hochwasser am Pegel Passau (Donau), 0,2 km entfernt. Der nächste Pegel muss nicht an dem Gewässer liegen, das diesen Ort betrifft.“ (Ort: Passau)
- Pollenflug in Stuttgart: „mäßig an der Station Stuttgart Hohenheimer Straße, 1,1 km entfernt.“ (Ort: Stuttgart)
- Unfälle am Alexanderplatz: „Unfälle mit Personenschaden je km² und JahrHier: Umkreis 300 m, 2023 bis 202520315,90,8“ (Ort: Alexanderplatz)
- Wie gut ist Bergedorf angebunden?: „Mindestens 100 Abfahrten am WerktagHier: Umkreis 1000 mja, 4.011 Abfahrten96,2 %66,4 %“ (Ort: Bergedorf)
- Kita in der Nähe Potsdam: „SupermarktHier: im eigenen oder angrenzenden km²ja, 44 m96,2 %83,9 %“ (Ort: Potsdam)
- Ausschreibungen Tiefbau Hannover: „Mi 16.12.9 bis 11 °C0,0 mm37 km/hDo 17.12.5 bis 8 °C0,0 mm22 km/hFr 18.12.5 bis 8 °C0,0 mm13 km/hunter 5 °CSa 19.12.5 bis 8 °C0,0 mm17 km/hunter 5 °CSo 20.12.5 “ (Ort: Hannover)
- Bauwetter Rostock: „Mi 16.12.9 bis 10 °C0,0 mm38 km/hDo 17.12.5 bis 7 °C0,2 mm30 km/hFr 18.12.6 bis 7 °C0,0 mm30 km/hSa 19.12.4 bis 6 °C0,0 mm26 km/hunter 5 °CSo 20.12.5 bis 6 °C0,“ (Ort: Rostock)
- Grundwasser Hamburg-Wilhelmsburg: „Mi 16.12.10 bis 11 °C0,0 mm36 km/hDo 17.12.7 bis 8 °C0,9 mm24 km/hFr 18.12.6 bis 8 °C0,0 mm24 km/hSa 19.12.6 bis 8 °C0,0 mm24 km/hSo 20.12.6 bis 7 °C0,0 mm17 km“ (Ort: Hamburg-Wilhelmsburg)
- Bebauungsplan Frankfurt Sachsenhausen: „Mi 16.12.9 bis 10 °C0,0 mm25 km/hDo 17.12.5 bis 8 °C0,0 mm26 km/hunter 5 °CFr 18.12.6 bis 9 °C0,0 mm17 km/hSa 19.12.5 bis 8 °C0,5 mm24 km/hSo 20.12.6 bis 8 °C2,“ (Ort: Sachsenhausen)
- Gewerbeflächen in Grevenbroich: „Gewerbefläche im Gewerbegebiet Industriepark Elsbachtal, Grevenbroich · 3 km · 83.000 m² · Mittelfristig verfügbare Fläche (2-5 Jahre) · Exposé“ (Ort: Grevenbroich)
- Baustellen in München: „Weinstr. 4 · 0,1 km · 02.09.2026 bis 31.03.2027“ (Ort: München)
- Marienplatz 1, München: keine (Ort: Thomass-Eck, Marienplatz 1)
- Bahnhofstraße 10, Kleve: „Grün: Park ab 1 ha etwa 300 m, Wald etwa 400 m · 4 % Grün in 500 m · WHO-Empfehlung erfüllt (Deutschland: für 52,2 % erfüllt) ›OSM“ (Ort: Bahnhofstraße 10)

## Befund des feindseligen Richters

Steht in `docs/analyse/sichtbarkeit-richter.md` (frisches Modell ohne Vorwissen, Anleitung `tools/pruefung/richter.md`).

## Entscheidung

Schreibt der Nutzer, nicht die KI (Grundsatz 4). Was wird geändert, was bleibt, warum:

- …
