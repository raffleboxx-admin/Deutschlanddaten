# Prüfung der Sichtbarkeit (erzeugt)

Erzeugt mit `node tools/pruefung/sichtbarkeit.mjs` am 2026-12-16 gegen https://lagebild-dah.pages.dev; 44 Prüfungen (22 Fragen × Rechner und iPhone 13) in 265 s, höchstens 2 Seiten gleichzeitig. Methode und Grundsätze: `docs/analyse/sichtbarkeit.md`. Nicht von Hand ändern.

## Verzehnfachung: Ausgangswert und Ziel

| Kennzahl | jetzt | Ziel (ein Zehntel) | letzter Lauf |
|---|---|---|---|
| Zeit bis zur Antwort, Median | 2,5 s | 0,2 s | 4,9 s |
| Scrollweg bis zur Antwort, Median | 0 px | 0 px | 0 px |
| Nicht erfüllte Prüfpunkte | 15 | 1 | 58 |
| Fragen ohne erkennbare Antwort | 0 | 0 | 0 |

## Prüfpunkte (nur Ja oder Nein)

| Punkt | Frage | Nein | geprüft |
|---|---|---|---|
| P1 | Die Antwort (Antwortzeile zum Thema, sonst erste Zahl oder ausdrückliche Fehlanzeige) steht ohne Scrollen auf dem ersten Bildschirm. | 0 | 44 |
| P2 | Die Antwort steht spätestens 3 s nach dem Absenden da. | 11 | 44 |
| P3 | Der gefundene Ort passt zur Frage (jedes Ortswort der Frage steht im Suchfeld oder in der Überschrift). | 0 | 44 |
| P4 | An der Antwort steht eine Quelle (Verweis „Quelle“ oder Kürzel). | 0 | 44 |
| P5 | Auf der Karte steht sichtbar, welches Thema gezeigt wird (Fokus-Hinweis im Bild). | 0 | 40 |
| P6 | Mindestens 25 % des Bildschirms zeigen Karte. | 2 | 44 |
| P7 | Keine Überbreite (nichts ragt seitlich aus dem Bildschirm). | 0 | 44 |
| P8 | Keine Skriptfehler und keine Rohwerte (undefined, NaN, null, [object) im Text. | 0 | 44 |
| P9 | Knöpfe im Antwortbereich sind mindestens 44 px hoch (nur Handy). | 0 | 22 |
| P10 | Keine Straße als „markiert“ gemeldet, wenn nach keiner Straße gefragt wurde. | 2 | 44 |

## Ergebnis je Frage und Gerät

| Frage | Gerät | Antwort nach | Scrollweg | Karte | P1 | P2 | P3 | P4 | P5 | P6 | P7 | P8 | P9 | P10 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Schulen in Leipzig | Rechner | 3,9 s | 0 px | 57 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Schulen in Leipzig | iPhone 13 | 1,8 s | 0 px | 36 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Bodenrichtwert Mainz | Rechner | 2,1 s | 0 px | 57 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Bodenrichtwert Mainz | iPhone 13 | 1,5 s | 0 px | 34 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Wie laut ist es in der Kastanienallee Berlin? | Rechner | 2,9 s | 0 px | 57 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Wie laut ist es in der Kastanienallee Berlin? | iPhone 13 | 2,2 s | 0 px | 34 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Glasfaser in Erfurt | Rechner | 1,7 s | 0 px | 56 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Glasfaser in Erfurt | iPhone 13 | 2,5 s | 0 px | 32 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Hebesatz Gewerbesteuer Köln | Rechner | 2,2 s | 0 px | 59 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Hebesatz Gewerbesteuer Köln | iPhone 13 | 2,6 s | 0 px | 40 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Wie heizen die Häuser in Freiburg? | Rechner | 2,1 s | 0 px | 59 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Wie heizen die Häuser in Freiburg? | iPhone 13 | 1,7 s | 0 px | 39 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Arbeitslosigkeit in Gelsenkirchen | Rechner | 1,9 s | 0 px | 59 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Arbeitslosigkeit in Gelsenkirchen | iPhone 13 | 1,3 s | 0 px | 39 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Miete in Hamburg-Altona | Rechner | 2,3 s | 0 px | 53 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Miete in Hamburg-Altona | iPhone 13 | 2,3 s | 0 px | 25 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Wetterwarnung Dresden | Rechner | 2,7 s | 0 px | 59 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Wetterwarnung Dresden | iPhone 13 | 2,4 s | 0 px | 39 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Hochwasser Passau | Rechner | 3,3 s | 0 px | 56 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Hochwasser Passau | iPhone 13 | 2,6 s | 0 px | 28 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Pollenflug in Stuttgart | Rechner | 2,1 s | 0 px | 59 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Pollenflug in Stuttgart | iPhone 13 | 1,6 s | 0 px | 40 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Unfälle am Alexanderplatz | Rechner | 2,9 s | 0 px | 57 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Unfälle am Alexanderplatz | iPhone 13 | 2,5 s | 0 px | 37 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Wie gut ist Bergedorf angebunden? | Rechner | 2,2 s | 0 px | 57 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Wie gut ist Bergedorf angebunden? | iPhone 13 | 2,7 s | 0 px | 36 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Kita in der Nähe Potsdam | Rechner | 3,2 s | 0 px | 56 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Kita in der Nähe Potsdam | iPhone 13 | 1,9 s | 0 px | 30 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Ausschreibungen Tiefbau Hannover | Rechner | 2,8 s | 0 px | 59 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Ausschreibungen Tiefbau Hannover | iPhone 13 | 2,4 s | 0 px | 39 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Bauwetter Rostock | Rechner | 2,5 s | 0 px | 59 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Bauwetter Rostock | iPhone 13 | 1,7 s | 0 px | 40 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Grundwasser Hamburg-Wilhelmsburg | Rechner | 2 s | 0 px | 56 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✗ |
| Grundwasser Hamburg-Wilhelmsburg | iPhone 13 | 2 s | 0 px | 31 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ |
| Bebauungsplan Frankfurt Sachsenhausen | Rechner | 4 s | 0 px | 55 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Bebauungsplan Frankfurt Sachsenhausen | iPhone 13 | 3,1 s | 0 px | 28 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Gewerbeflächen in Grevenbroich | Rechner | 2,9 s | 0 px | 56 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Gewerbeflächen in Grevenbroich | iPhone 13 | 2,2 s | 0 px | 33 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Baustellen in München | Rechner | 4 s | 0 px | 40 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Baustellen in München | iPhone 13 | 3,8 s | 0 px | 12 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Marienplatz 1, München | Rechner | 4,3 s | 0 px | 53 % | ✓ | ✗ | ✓ | ✓ | – | ✓ | ✓ | ✓ | – | ✓ |
| Marienplatz 1, München | iPhone 13 | 3,1 s | 0 px | 40 % | ✓ | ✗ | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ |
| Bahnhofstraße 10, Kleve | Rechner | 3,8 s | 0 px | 53 % | ✓ | ✗ | ✓ | ✓ | – | ✓ | ✓ | ✓ | – | ✓ |
| Bahnhofstraße 10, Kleve | iPhone 13 | 4,1 s | 0 px | 40 % | ✓ | ✗ | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ |

## Erste Antwort, wie die Prüfung sie gefunden hat

- Schulen in Leipzig: „Nächste Schule: Anna-Magdalena-Bach-Schule, 650 m Luftlinie · 39 Schulen im Umkreis von 2 km“ (Ort: Leipzig)
- Bodenrichtwert Mainz: „Bodenrichtwert: 6.535 € je m² Grundstück, ohne Gebäude · Zone 1017, Kerngebiet (MK) · Stichtag 01.01.2026“ (Ort: Mainz)
- Wie laut ist es in der Kastanienallee Berlin?: „Straßenlärm: 69 bis 74 dB(A) über 24 Stunden, nachts 60 bis 64 dB(A). Die WHO empfiehlt für Straßenverkehr unter 53 dB(A), nachts unter 45 dB(A).“ (Ort: Kastanienallee, Berlin)
- Glasfaser in Erfurt: „Glasfaser bis ins Haus: 0 % der Haushalte in der 100-m-Zelle · mindestens 1.000 Mbit/s über irgendeine Technik: 100 %“ (Ort: Erfurt)
- Hebesatz Gewerbesteuer Köln: „Köln: Hebesatz Gewerbesteuer: 475 % (2023)“ (Ort: Köln)
- Wie heizen die Häuser in Freiburg?: „Im Umkreis von rund 150 m führt der Zensus 2022 keine Gebäude mit Wohnraum, oder die Zahlen sind geheim gehalten.“ (Ort: Freiburg)
- Arbeitslosigkeit in Gelsenkirchen: „Arbeitslosenquote im Kreis 2025: 15,2 % (Deutschland 6,3 %) · 20.770 Arbeitslose, davon 9.089 langzeitarbeitslos“ (Ort: Gelsenkirchen)
- Miete in Hamburg-Altona: „Nettokaltmiete laut Zensus 2022: 10,5 € je m² in der 1-km-Zelle · Bestandsmieten im Mai 2022, keine Angebotsmieten“ (Ort: Hamburg-Altona, Paul-Nevermann-Platz)
- Wetterwarnung Dresden: „Keine Wetterwarnung des Deutschen Wetterdienstes für diese Gemeinde.“ (Ort: Dresden)
- Hochwasser Passau: „Pegel Passau (Donau), 0,2 km: kein Hochwasser. Der nächste Pegel muss nicht an dem Gewässer liegen, das diesen Ort betrifft; ob das Grundstück in einer Hochwass“ (Ort: Passau)
- Pollenflug in Stuttgart: „Pollenflug heute: keine Belastung bei allen acht Pollenarten · Gebiet Hohenlohe/mittlerer Neckar/Oberschwaben“ (Ort: Stuttgart)
- Unfälle am Alexanderplatz: „175 Unfälle mit Verletzten im Umkreis von 300 m, 2023 bis 2025, davon 16 mit Getöteten oder Schwerverletzten“ (Ort: Alexanderplatz, Berlin)
- Wie gut ist Bergedorf angebunden?: „1.886 Abfahrten am Werktag an 11 Haltestellen im Umkreis von 500 m · nächste: Spieringstraße, 110 m (Bus 332)“ (Ort: Bergedorf, Hamburg)
- Kita in der Nähe Potsdam: „Nächste Kita: Kindertagesstätte am Holländischen Viertel "Clara Zetkin", 430 m Luftlinie · 32 im Umkreis von 2 km“ (Ort: Potsdam)
- Ausschreibungen Tiefbau Hannover: „11 offene Ausschreibungen für Tiefbau, Straße, Kanal im Umkreis von 50 km · nächste Frist 17.12.2026: Oberflächenbehandlung und Markierungsarbeiten auf Kreisstr“ (Ort: Hannover)
- Bauwetter Rostock: „Bauwetter, 7 Tage in der Arbeitszeit: 4 unter 5 °C“ (Ort: Rostock)
- Grundwasser Hamburg-Wilhelmsburg: „Grundwasser: Kleinster Flurabstand (hoher Grundwasserstand) 2,0 - 3,0 m unter Gelände (Übersichtskarte aus Messstellen)“ (Ort: Hamburg-Wilhelmsburg)
- Bebauungsplan Frankfurt Sachsenhausen: „Kein Bebauungsplan in Kraft laut Dienst. Ohne Plan richtet sich das Bauen nach § 34 BauGB (bebauter Ortsteil) oder § 35 BauGB (Außenbereich); verbindlich ist da“ (Ort: Sachsenhausen, Frankfurt am Main)
- Gewerbeflächen in Grevenbroich: „16 freie Gewerbeflächen im Umkreis von 5 km · nächste: Gewerbefläche im Gewerbegebiet Industriepark Elsbachtal, Grevenbroich, 3 km, 83.000 m²“ (Ort: Grevenbroich)
- Baustellen in München: „12 laufende Baustellen und Sperrungen in der Nähe · nächste: Weinstr. 4, 0,1 km, bis 31.03.2027“ (Ort: München)
- Marienplatz 1, München: „Am Grundstück: keine Hochwassergefahrenfläche · kein Überschwemmungs- oder Wasserschutzgebiet · EinzelheitenLänder, BfG“ (Ort: Thomass-Eck, Marienplatz 1, München)
- Bahnhofstraße 10, Kleve: „Grün: Park ab 1 ha etwa 300 m, Wald etwa 400 m · 4 % Grün in 500 m · WHO-Empfehlung erfüllt (Deutschland: für 52,2 % erfüllt) ›OSM“ (Ort: Bahnhofstraße 10, Kleve)

## Befund des feindseligen Richters

Steht in `docs/analyse/sichtbarkeit-richter.md` (frisches Modell ohne Vorwissen, Anleitung `tools/pruefung/richter.md`).

## Entscheidung

Schreibt der Nutzer, nicht die KI (Grundsatz 4). Was wird geändert, was bleibt, warum:

- …
