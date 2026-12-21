# Prüfung der Sichtbarkeit (erzeugt)

Erzeugt mit `node tools/pruefung/sichtbarkeit.mjs` am 2026-12-21 gegen https://lagebild-dah.pages.dev; 60 Prüfungen (30 Fragen × Rechner und iPhone 13) in 357 s, höchstens 2 Seiten gleichzeitig. Methode und Grundsätze: `docs/analyse/sichtbarkeit.md`. Nicht von Hand ändern.

## Verzehnfachung: Ausgangswert und Ziel

| Kennzahl | jetzt | Ziel (ein Zehntel) | letzter Lauf |
|---|---|---|---|
| Zeit bis zur Antwort, Median | 2,4 s | 0,2 s | 4,2 s |
| Scrollweg bis zur Antwort, Median | 0 px | 0 px | 0 px |
| Nicht erfüllte Prüfpunkte | 17 | 1 | 62 |
| Fragen ohne erkennbare Antwort | 0 | 0 | 0 |

## Prüfpunkte (nur Ja oder Nein)

| Punkt | Frage | Nein | geprüft |
|---|---|---|---|
| P1 | Die Antwort (Antwortzeile zum Thema, sonst erste Zahl oder ausdrückliche Fehlanzeige) steht ohne Scrollen auf dem ersten Bildschirm. | 4 | 60 |
| P2 | Die Antwort steht spätestens 3 s nach dem Absenden da. | 10 | 60 |
| P3 | Der gefundene Ort passt zur Frage (jedes Ortswort der Frage steht im Suchfeld oder in der Überschrift). | 0 | 60 |
| P4 | An der Antwort steht eine Quelle (Verweis „Quelle“ oder Kürzel). | 0 | 60 |
| P5 | Auf der Karte steht sichtbar, welches Thema gezeigt wird (Fokus-Hinweis im Bild). | 0 | 56 |
| P6 | Mindestens 25 % des Bildschirms zeigen Karte. | 3 | 60 |
| P7 | Keine Überbreite (nichts ragt seitlich aus dem Bildschirm). | 0 | 60 |
| P8 | Keine Skriptfehler und keine Rohwerte (undefined, NaN, null, [object) im Text. | 0 | 60 |
| P9 | Knöpfe im Antwortbereich sind mindestens 44 px hoch (nur Handy). | 0 | 30 |
| P10 | Keine Straße als „markiert“ gemeldet, wenn nach keiner Straße gefragt wurde. | 0 | 60 |

## Ergebnis je Frage und Gerät

| Frage | Gerät | Antwort nach | Scrollweg | Karte | P1 | P2 | P3 | P4 | P5 | P6 | P7 | P8 | P9 | P10 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Schulen in Leipzig | Rechner | 1,9 s | 0 px | 57 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Schulen in Leipzig | iPhone 13 | 2,1 s | 0 px | 36 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Bodenrichtwert Mainz | Rechner | 2,6 s | 0 px | 57 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Bodenrichtwert Mainz | iPhone 13 | 2,7 s | 0 px | 34 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Wie laut ist es in der Kastanienallee Berlin? | Rechner | 2,4 s | 0 px | 57 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Wie laut ist es in der Kastanienallee Berlin? | iPhone 13 | 1,8 s | 0 px | 34 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Glasfaser in Erfurt | Rechner | 2,4 s | 0 px | 56 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Glasfaser in Erfurt | iPhone 13 | 2,4 s | 0 px | 32 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Hebesatz Gewerbesteuer Köln | Rechner | 1,9 s | 0 px | 56 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Hebesatz Gewerbesteuer Köln | iPhone 13 | 2,6 s | 0 px | 33 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Wie heizen die Häuser in Freiburg? | Rechner | 1,6 s | 0 px | 56 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Wie heizen die Häuser in Freiburg? | iPhone 13 | 2,2 s | 0 px | 32 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Arbeitslosigkeit in Gelsenkirchen | Rechner | 1,7 s | 0 px | 56 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Arbeitslosigkeit in Gelsenkirchen | iPhone 13 | 3,6 s | 0 px | 28 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Miete in Hamburg-Altona | Rechner | 2,3 s | 0 px | 53 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Miete in Hamburg-Altona | iPhone 13 | 2,1 s | 0 px | 25 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Wetterwarnung Dresden | Rechner | 2,9 s | 0 px | 56 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Wetterwarnung Dresden | iPhone 13 | 2,7 s | 0 px | 32 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Hochwasser Passau | Rechner | 3,3 s | 0 px | 56 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Hochwasser Passau | iPhone 13 | 3 s | 0 px | 28 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Pollenflug in Stuttgart | Rechner | 1,5 s | 0 px | 56 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Pollenflug in Stuttgart | iPhone 13 | 1,9 s | 0 px | 29 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Unfälle am Alexanderplatz | Rechner | 2,4 s | 0 px | 57 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Unfälle am Alexanderplatz | iPhone 13 | 1,9 s | 0 px | 37 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Wie gut ist Bergedorf angebunden? | Rechner | 2,1 s | 0 px | 57 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Wie gut ist Bergedorf angebunden? | iPhone 13 | 1,7 s | 0 px | 36 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Kita in der Nähe Potsdam | Rechner | 2,5 s | 0 px | 56 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Kita in der Nähe Potsdam | iPhone 13 | 2,6 s | 0 px | 30 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Ausschreibungen Tiefbau Hannover | Rechner | 2,9 s | 0 px | 56 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Ausschreibungen Tiefbau Hannover | iPhone 13 | 2,5 s | 0 px | 28 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Bauwetter Rostock | Rechner | 2,5 s | 0 px | 57 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Bauwetter Rostock | iPhone 13 | 2,5 s | 0 px | 33 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Grundwasser Hamburg-Wilhelmsburg | Rechner | 2,1 s | 0 px | 56 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Grundwasser Hamburg-Wilhelmsburg | iPhone 13 | 1,7 s | 0 px | 31 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Bebauungsplan Frankfurt Sachsenhausen | Rechner | 3 s | 0 px | 53 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Bebauungsplan Frankfurt Sachsenhausen | iPhone 13 | 1,4 s | 0 px | 21 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Solarpark bei Jüterbog | Rechner | 3,8 s | 0 px | 56 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Solarpark bei Jüterbog | iPhone 13 | 4,2 s | 0 px | 32 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Wohnbau Flächennutzungsplan Rieseby | Rechner | 2,6 s | – px | 55 % | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Wohnbau Flächennutzungsplan Rieseby | iPhone 13 | 2,6 s | – px | 28 % | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Rechenzentrum bei Frankfurt Griesheim | Rechner | 2,8 s | 0 px | 56 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Rechenzentrum bei Frankfurt Griesheim | iPhone 13 | 1,6 s | 0 px | 33 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Fahrraddiebstahl Berlin Kreuzberg | Rechner | 2 s | 0 px | 56 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Fahrraddiebstahl Berlin Kreuzberg | iPhone 13 | 2 s | 0 px | 29 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Aufzug Hamburg Hauptbahnhof | Rechner | 1,3 s | – px | 56 % | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Aufzug Hamburg Hauptbahnhof | iPhone 13 | 1,7 s | – px | 28 % | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Luftbild Dortmund Innenstadt | Rechner | 2,3 s | 0 px | 57 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Luftbild Dortmund Innenstadt | iPhone 13 | 1,6 s | 0 px | 34 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Abgeordnete Wahlkreis Leipzig | Rechner | 3,3 s | 0 px | 55 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Abgeordnete Wahlkreis Leipzig | iPhone 13 | 2,5 s | 0 px | 27 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Fahrzeit zur Notaufnahme in Prenzlau | Rechner | 2,3 s | 0 px | 55 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Fahrzeit zur Notaufnahme in Prenzlau | iPhone 13 | 2 s | 0 px | 28 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Gewerbeflächen in Grevenbroich | Rechner | 1,8 s | 0 px | 56 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Gewerbeflächen in Grevenbroich | iPhone 13 | 1,7 s | 0 px | 33 % | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Baustellen in München | Rechner | 3,2 s | 0 px | 40 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| Baustellen in München | iPhone 13 | 3,4 s | 0 px | 16 % | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Marienplatz 1, München | Rechner | 3,6 s | 0 px | 53 % | ✓ | ✗ | ✓ | ✓ | – | ✓ | ✓ | ✓ | – | ✓ |
| Marienplatz 1, München | iPhone 13 | 3,3 s | 0 px | 40 % | ✓ | ✗ | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ |
| Bahnhofstraße 10, Kleve | Rechner | 2,4 s | 0 px | 53 % | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ | – | ✓ |
| Bahnhofstraße 10, Kleve | iPhone 13 | 2,3 s | 0 px | 40 % | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ |

## Erste Antwort, wie die Prüfung sie gefunden hat

- Schulen in Leipzig: „Nächste Schule: Anna-Magdalena-Bach-Schule, 650 m Luftlinie · 39 Schulen im Umkreis von 2 km“ (Ort: Leipzig)
- Bodenrichtwert Mainz: „Bodenrichtwert: 6.535 € je m² Grundstück, ohne Gebäude · Zone 1017, Kerngebiet (MK) · Stichtag 01.01.2026“ (Ort: Mainz)
- Wie laut ist es in der Kastanienallee Berlin?: „Straßenlärm: 64 bis 69 dB(A) über 24 Stunden, nachts 55 bis 59 dB(A). Die WHO empfiehlt für Straßenverkehr unter 53 dB(A), nachts unter 45 dB(A).“ (Ort: Kastanienallee, Berlin)
- Glasfaser in Erfurt: „Glasfaser bis ins Haus: 0 % der Haushalte in der 100-m-Zelle (Block um den Punkt) · Gigabit (1.000 Mbit/s) über Kabelnetz oder Glasfaser zusammen: 100 %“ (Ort: Erfurt)
- Hebesatz Gewerbesteuer Köln: „Köln: Hebesatz Gewerbesteuer: 475 % (2023) · Der Hebesatz ist der Faktor, mit dem die Gemeinde den Steuermessbetrag vervielfacht; höher heißt höhere Steuer.“ (Ort: Köln)
- Wie heizen die Häuser in Freiburg?: „Gebäude mit Wohnraum im Umkreis von 300 m heizen meist mit Gas (79,5 % der Angaben) · überwiegende Heizungsart Zentralheizung (82,3 %)“ (Ort: Freiburg im Breisgau)
- Arbeitslosigkeit in Gelsenkirchen: „Arbeitslosenquote im Kreis 2025: 15,2 % (Deutschland 6,3 %) · 20.770 Arbeitslose, davon 9.089 langzeitarbeitslos“ (Ort: Gelsenkirchen)
- Miete in Hamburg-Altona: „Nettokaltmiete laut Zensus 2022: 10,5 € je m² in der 1-km-Zelle · Bestandsmieten im Mai 2022, keine Angebotsmieten“ (Ort: Hamburg-Altona, Paul-Nevermann-Platz)
- Wetterwarnung Dresden: „Keine Wetterwarnung des Deutschen Wetterdienstes für diese Gemeinde.“ (Ort: Dresden)
- Hochwasser Passau: „Keine Hochwasser-Gefahrenfläche am Punkt in den Gefahrenkarten der Länder. Kartiert sind nur Gewässer mit erheblichem Risiko; Starkregen kann trotzdem überflute“ (Ort: Passau)
- Pollenflug in Stuttgart: „Pollenflug heute: keine Belastung bei allen acht Pollenarten · Gebiet Hohenlohe/mittlerer Neckar/Oberschwaben“ (Ort: Stuttgart)
- Unfälle am Alexanderplatz: „172 Unfälle mit Verletzten im Umkreis von 300 m, 2023 bis 2025, davon 15 mit Getöteten oder Schwerverletzten“ (Ort: Alexanderplatz, Berlin)
- Wie gut ist Bergedorf angebunden?: „2.039 Abfahrten am Werktag an 12 Haltestellen im Umkreis von 500 m · nächste: Spieringstraße, 120 m (Bus 332)“ (Ort: Bergedorf, Hamburg)
- Kita in der Nähe Potsdam: „Nächste Kita: Kindertagesstätte am Holländischen Viertel "Clara Zetkin", 430 m Luftlinie · 32 im Umkreis von 2 km“ (Ort: Potsdam)
- Ausschreibungen Tiefbau Hannover: „10 offene Ausschreibungen für Tiefbau, Straße, Kanal im Umkreis von 50 km · nächste Frist 22.12.2026: Stadtwerke Barsinghausen: Neubau des Wasserwerks Eckerde -“ (Ort: Hannover)
- Bauwetter Rostock: „Bauwetter, 7 Tage in der Arbeitszeit: 2 Tage unter 5 °C (Beton und Mörtel brauchen Schutz)“ (Ort: Rostock)
- Grundwasser Hamburg-Wilhelmsburg: „Grundwasser: Kleinster Flurabstand (hoher Grundwasserstand) 2,0 - 3,0 m unter Gelände, also so tief steht das Grundwasser unter der Oberfläche (Übersichtskarte “ (Ort: Wilhelmsburg, Hamburg)
- Bebauungsplan Frankfurt Sachsenhausen: „Kein Bebauungsplan in Kraft laut Dienst. Ohne Plan gilt im bebauten Ortsteil: Neues muss sich in die Umgebung einfügen (§ 34 BauGB); im Außenbereich ist Bauen n“ (Ort: Sachsenhausen, Frankfurt am Main)
- Solarpark bei Jüterbog: „Die Zelle liegt in der Flächenkulisse, also dort, wo das EEG Solarparks fördern kann, und kein geprüfter Ausschluss greift. Zu beachten: Trinkwasserschutzgebiet“ (Ort: Jüterbog)
- Wohnbau Flächennutzungsplan Rieseby: keine (Ort: Rieseby)
- Rechenzentrum bei Frankfurt Griesheim: „Kein geprüfter Ausschluss · Umspannwerk ab 110 kV 0,6 km, ab 220 kV 1,2 km · freie Netzkapazität nicht offen“ (Ort: Frankfurt-Griesheim Übergabebahnof, Gutleutstraße, Frankfurt am Main)
- Fahrraddiebstahl Berlin Kreuzberg: „Planungsraum Wassertorplatz (Friedrichshain-Kreuzberg, 0,389 km²): 55 Fahrraddiebstähle bei der Polizei angezeigt in den letzten 12 Monaten, 141,4 je km² · Berl“ (Ort: Kreuzberg, Berlin)
- Aufzug Hamburg Hauptbahnhof: keine (Ort: Hamburg Hauptbahnhof, Glockengießerwall)
- Luftbild Dortmund Innenstadt: „Luftbild Nordrhein-Westfalen (DOP, 10 cm) · frühere Luftbilder aus 13 Jahrgängen, der älteste von 1952“ (Ort: Innenstadt Ost, Dortmund)
- Abgeordnete Wahlkreis Leipzig: „Bundestagswahlkreis 152 Leipzig II: Sören Pellmann (Die Linke, Direktmandat) · aus dem Wahlkreis außerdem Paula Piechotta (BÜNDNIS 90/DIE GRÜNEN) · Landtagswahl“ (Ort: Leipzig)
- Fahrzeit zur Notaufnahme in Prenzlau: „Mit dem Auto bis zur nächsten Notaufnahme: 8,4 Min. im Mittel der Gemeinde Prenzlau (Kreis 14,9 Min., Deutschland 11,1 Min.)“ (Ort: Prenzlau)
- Gewerbeflächen in Grevenbroich: „11 freie Gewerbeflächen im Umkreis von 5 km · nächste: Gewerbefläche im Gewerbegebiet Industriepark Elsbachtal, Grevenbroich / Jüchen, 2,8 km, 83.000 m²“ (Ort: Grevenbroich)
- Baustellen in München: „12 laufende Baustellen und Sperrungen in der Nähe · nächste: Weinstr. 4, 0,1 km, bis 31.03.2027“ (Ort: München)
- Marienplatz 1, München: „Am Grundstück: keine Hochwassergefahrenfläche · kein Überschwemmungs- oder Wasserschutzgebiet · EinzelheitenLänder, BfG“ (Ort: Thomass-Eck, Marienplatz 1, München)
- Bahnhofstraße 10, Kleve: „Grün: Park ab 1 ha etwa 300 m, Wald etwa 400 m · 4 % Grün in 500 m · WHO-Empfehlung erfüllt (Deutschland: für 52,2 % erfüllt) ›OSM“ (Ort: Bahnhofstraße 10, Kleve)

## Befund des feindseligen Richters

Steht in `docs/analyse/sichtbarkeit-richter.md` (frisches Modell ohne Vorwissen, Anleitung `tools/pruefung/richter.md`).

## Entscheidung

Schreibt der Nutzer, nicht die KI (Grundsatz 4). Was wird geändert, was bleibt, warum:

- …
