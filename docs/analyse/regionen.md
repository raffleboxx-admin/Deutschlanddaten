# Regionalanalyse: Lebensbedingungen, Handlungsfelder, Energie (Stand 13. Dezember 2026)

Auf Wunsch des Nutzers erstellt. Grundlage sind ausschließlich die Kreisdaten, die das Projekt schon führt (400 Kreise und kreisfreie Städte). Alle Zahlen erzeugt `python3 tools/analyse/regionen.py` neu; die Tabelle mit allen 33 Kennzahlen je Kreis steht in `docs/analyse/regionen.csv`.

## Was diese Analyse kann und was nicht

- Sie vergleicht **Kennzahlen**, sie vergibt **keine Gesamtnote** für Lebensqualität. (Eine ausdrücklich als Setzung gekennzeichnete Bewertung je Kreis steht seit 13. Dezember 2026 auf Wunsch des Nutzers in `lebensqualitaet.md`.) Wie gut es sich irgendwo lebt, hängt an Dingen, die keine dieser Tabellen misst (Nachbarschaft, Natur, Wege, eigene Ansprüche), und an der Gewichtung, die jeder anders setzt.
- Alle Werte gelten für den **ganzen Kreis**. Innerhalb eines Kreises liegen Welten; dafür gibt es die Ortsauskunft und das 100-m-Gitter.
- Die Jahre sind gemischt: Zensus 2022 (Miete, Leerstand, Heizung), Einkommen 2024, Arbeitsmarkt und Insolvenzen 2025, Straftaten 2025, Unfälle 2025 (seit 13. Dezember 2026 amtliche Kreiszahlen statt Unfallatlas 2024), Baugenehmigungen 2021–2023, Energieanlagen und Ladepunkte Dezember 2026.
- Straftaten werden am Tatort gezählt; Städte mit vielen Pendlern, Besuchern und Bahnhöfen haben deshalb höhere Häufigkeitszahlen, ohne dass Bewohner häufiger betroffen sein müssen.
- Energieanlagen: nur Einheiten ab 100 kW mit veröffentlichter Koordinate aus dem Marktstammdatenregister. Über die vereinfachten Kreisgrenzen fallen 2.393 Einheiten (vor allem Offshore-Wind) heraus. Große konventionelle Kraftwerke fehlen als Punkt.

## 1. Länder im Überblick (Kreiswerte nach Einwohnern gewichtet)

| Land | Einkommen €/EW | Arbeitslos % | Insolvenzen je 1.000 Niederl. | Miete €/m² | Leerstand % | Alter | Wärmepumpe % | Ladepunkte je 1.000 EW | Wind kW/km² | Wind in Planung MW | Speicher in Planung MW |
|---|---|---|---|---|---|---|---|---|---|---|---|
| SH | 30.249 | 5,9 | 6,6 | 7,4 | 2,7 | 46,0 | 2,3 | 2,8 | 645 | 2.213 | 285 |
| HH | 32.004 | 8,3 | 8,1 | 9,2 | 1,9 | 42,3 | 0,9 | 3,5 | 162 | 8 | 1 |
| NI | 29.081 | 6,1 | 5,7 | 6,4 | 4,0 | 45,2 | 2,1 | 2,7 | 305 | 8.151 | 204 |
| HB | 26.546 | 11,6 | 6,2 | 7,4 | 3,7 | 43,1 | 0,5 | 2,3 | 440 | 14 | 65 |
| NW | 29.197 | 7,9 | 8,1 | 6,7 | 3,3 | 44,6 | 2,8 | 2,4 | 304 | 11.008 | 822 |
| HE | 31.673 | 5,8 | 6,5 | 7,8 | 3,8 | 44,4 | 2,3 | 2,7 | 145 | 2.444 | 67 |
| RP | 30.519 | 5,5 | 5,6 | 6,5 | 4,8 | 45,3 | 3,8 | 2,0 | 220 | 2.585 | 257 |
| BW | 31.963 | 4,6 | 5,1 | 7,9 | 4,2 | 44,2 | 3,9 | 3,2 | 66 | 1.203 | 560 |
| BY | 33.207 | 4,1 | 4,6 | 8,0 | 4,2 | 44,4 | 3,9 | 3,0 | 42 | 2.317 | 924 |
| SL | 26.618 | 7,4 | 3,5 | 6,1 | 5,5 | 46,5 | 2,0 | 1,5 | 238 | 248 | 11 |
| BE | 27.595 | 10,3 | 9,8 | 7,7 | 2,0 | 42,8 | 0,7 | 2,2 | 19 | 0 | 0 |
| BB | 27.566 | 6,4 | 4,3 | 6,2 | 5,0 | 47,7 | 3,2 | 2,0 | 324 | 4.045 | 1.500 |
| MV | 26.913 | 8,0 | 4,0 | 5,8 | 5,5 | 48,3 | 2,0 | 2,1 | 196 | 2.661 | 595 |
| SN | 26.813 | 6,9 | 5,5 | 5,6 | 8,4 | 47,2 | 2,2 | 1,8 | 88 | 706 | 657 |
| ST | 26.294 | 8,0 | – | 5,3 | 8,8 | 48,4 | 1,9 | 1,8 | 280 | 2.188 | 332 |
| TH | 26.494 | 6,4 | 4,1 | 5,5 | 7,7 | 48,2 | 1,9 | 2,1 | 125 | 1.458 | 62 |
| **DE** | **30.071** | **6,3** | **6,2** | **7,1** | **4,3** | **45,0** | **2,8** | **2,6** | | **41.249** | **6.342** |

Sachsen-Anhalt meldet keine Insolvenzen je Kreis. Wohnfläche, Pendler und weitere Spalten stehen in der CSV.

**Kreisfreie Städte gegen Landkreise** (97 gegen 303): Städte haben höhere Arbeitslosigkeit (8,7 gegen 5,3 %), mehr Firmeninsolvenzen (7,9 gegen 5,4), höhere Mieten (7,9 gegen 6,7 €/m²), weniger Leerstand (3,4 gegen 4,6 %), jüngere Bevölkerung (43,3 gegen 45,7 Jahre) und doppelt so viele Straftaten je Einwohner (Tatortprinzip, siehe oben). Das verfügbare Einkommen je Einwohner ist in den Landkreisen im Mittel höher (30.546 gegen 28.961 €).

## 2. Wo mehrere Belastungen zusammenkommen

Geprüft wurde für jeden Kreis, bei wie vielen von sechs Kennzahlen er im ungünstigsten Fünftel liegt: Arbeitslosenquote über 7,4 %, Einkommen unter 27.186 €, Leerstand über 6,2 %, Durchschnittsalter über 47,3 Jahre, Firmeninsolvenzen über 7,0 je 1.000 Niederlassungen, Straftaten über 7.065 je 100.000. Das ist **keine Rangliste**, sondern ein Hinweis, wo sich Probleme bündeln. 191 Kreise liegen bei keiner der sechs im ungünstigsten Fünftel (davon 68 in Bayern, 35 in Baden-Württemberg).

Bei vier oder mehr Kennzahlen (42 Kreise) zeigen sich zwei deutlich verschiedene Muster:

**a) Strukturwandel in alten Industriestädten** (Arbeitslosigkeit, niedriges Einkommen, Firmeninsolvenzen, Straftaten; Leerstand und Alter dagegen unauffällig): Ruhrgebiet (Gelsenkirchen 15,2 % Arbeitslose, Duisburg, Essen, Oberhausen, Herne, Hagen, Dortmund, Bochum, Bottrop, Recklinghausen, Hamm), Wuppertal, Mönchengladbach, Städteregion Aachen, Bremerhaven (14,5 %), Emden, Wilhelmshaven, Flensburg, Kaiserslautern, Ludwigshafen, Leipzig.
Was hier helfen würde, laut den Daten: Arbeitsplätze und Gründungen (die Firmeninsolvenzen sind hoch), nicht Wohnraum – Leerstand und Mieten sind moderat.

**b) Schrumpfende, alternde Regionen im Osten** (Leerstand, Alter, niedriges Einkommen, oft Arbeitslosigkeit; Insolvenzen und Straftaten eher unauffällig): Gera (alle sechs), Brandenburg an der Havel, Frankfurt (Oder), Stendal, Mecklenburgische Seenplatte, Vorpommern-Greifswald, Prignitz, Görlitz, Chemnitz, Dessau-Roßlau, Halle, Magdeburg, Altmarkkreis Salzwedel, Anhalt-Bitterfeld, Mansfeld-Südharz, Salzlandkreis, Nordhausen, Kyffhäuserkreis, Altenburger Land; dazu Pirmasens und Cottbus.
Was hier helfen würde, laut den Daten: Der Leerstand (Altenburger Land 14,6 %, Zwickau, Vogtlandkreis, Dessau-Roßlau über 12 %) ist zugleich Chance – günstiger Wohnraum (Mieten um 5 €/m²) für Zuzug, wenn Arbeit, Breitband und Anbindung stimmen. Ladeinfrastruktur und Wärmewende hinken hier ebenfalls hinterher (Abschnitt 3).

## 3. Wo es besser werden könnte – Handlungsfelder

**Wohnungsmangel:** 35 Kreise haben hohe Mieten (über 7,64 €/m²) und wenig Leerstand (unter 3,3 %). Am wenigsten neue Wohnungen genehmigt (Mittel 2021–2023 je 1.000 Einwohner und Jahr; Median aller Kreise 3,2) haben davon Karlsruhe (2,0), Bremen (2,0), Hochtaunuskreis (2,1), Mainz (2,5), Offenbach (2,7), Köln (2,7), Ebersberg (2,9), Rhein-Erft-Kreis (2,9), Main-Taunus-Kreis (2,9), Bonn (2,9), Fürstenfeldbruck (3,0), Düsseldorf (3,1). Dort klafft Bedarf und Neubau am weitesten auseinander.

**Wärmewende:** Laut Zensus 2022 heizen in Wilhelmshaven 97,6 % der Wohnungen mit Gas, Öl oder Kohle; über 93 % auch in Mönchengladbach, Oldenburg, Ammerland, Leer, Delmenhorst, Frankenthal und Osnabrück. Der Nordwesten hängt besonders am Erdgas. Wärmepumpen haben bundesweit erst 2,8 % (Stand 2022), Fernwärme ist in Ostdeutschland und einigen Großstädten stark (Flensburg 93 %).

**Laden für Elektroautos:** Median 2,4 öffentliche Ladepunkte je 1.000 Einwohner. Am dünnsten unter den Landkreisen: Kusel (0,8), Wittenberg (0,9), Südwestpfalz (1,0), Jerichower Land (1,0), Prignitz (1,1), Altenkirchen (1,1), Elbe-Elster (1,2), Neunkirchen und Saarlouis (1,2), Nordsachsen (1,2). Das Saarland liegt als Land bei 1,5.

**Pendeln:** Starke Einpendlerzentren (Schweinfurt, Wolfsburg, Frankfurt am Main, Regensburg, Coburg) ziehen Verkehr aus dem Umland; typische Auspendlerkreise sind Südwestpfalz, Rhein-Pfalz-Kreis, Fürth (Landkreis), Kusel, Bayreuth (Landkreis). Dort lohnt Nahverkehr und Schnellladen an Pendlerachsen.

## 4. Windkraft: wo steht viel, wo kommt viel, wo fast nichts

**Bestand** (MW in Betrieb, an Land): bundesweit 72.258 MW in den Kreisen. Am dichtesten: Dithmarschen (1.674 kW je km²), Emden (1.444), Paderborn (1.351), Nordfriesland (1.238), Salzgitter, Bremerhaven, Aurich, Alzey-Worms. Als Land: Schleswig-Holstein 645 kW/km², Bayern 42, Baden-Württemberg 66, Sachsen 88.

**In Planung** (im Register gemeldet, 41.249 MW): Höxter (1.849 MW), Emsland (1.527), Hochsauerlandkreis (1.040), Siegen-Wittgenstein (930), Vorpommern-Greifswald (919), Uckermark (903), Paderborn (870), Borken (776), Cloppenburg (671), Ludwigslust-Parchim (667). Nordrhein-Westfalen meldet mit 11.008 MW die meiste geplante Leistung.

**Dünn besiedelt, kaum Wind, kaum Planung** (Landkreise unter 200 Einwohnern je km², Bestand im untersten Fünftel unter 12 kW/km², unter 20 MW in Planung; 23 Kreise): fast alle in Bayern – Cham (1.527 km², 0 MW), Passau, Regen, Freyung-Grafenau, Rottal-Inn, Straubing-Bogen, Deggendorf, Dingolfing-Landau, Landshut, Erding, Rosenheim, Traunstein, Miesbach, Bad Tölz-Wolfratshausen, Garmisch-Partenkirchen, Berchtesgadener Land, Weilheim-Schongau, Forchheim –, dazu Waldshut und Biberach (BW), Sonneberg und Saalfeld-Rudolstadt (TH), Ahrweiler (RP).
**Vorsicht:** Das sind Kreise, in denen nach den Registerdaten wenig passiert – nicht automatisch Gebiete mit Windpotenzial. Ob Windkraft dort sinnvoll und zulässig ist, entscheiden Windgeschwindigkeit (nicht im Projekt), Alpen- und Mittelgebirgslagen, Schutzgebiete (BfN, im Standort-Check), Abstände zu Siedlungen, Luftverkehr und vor allem die **Flächenausweisung der Regionalplanung** nach dem Windenergieflächenbedarfsgesetz. Die Alpenkreise fallen aus naturräumlichen Gründen weitgehend heraus; im Bayerischen Wald und in Niederbayern (Cham, Passau, Rottal-Inn, Straubing-Bogen, Landshut) ist die Lücke am auffälligsten. Für eine echte Potenzialkarte fehlen: Windatlas (DWD-Windraster, CC BY 4.0, noch nicht angebunden), ausgewiesene Windvorranggebiete der Regionalpläne (in NRW und Bayern offen, siehe `docs/recherche/luecken-2026-12.md`), Netzanschlusskapazität (nicht offen).

## 5. Solar, Speicher, Kraftwerke

**Freiflächen-Solar** (in Betrieb): Märkisch-Oderland (1.202 MW), Mecklenburgische Seenplatte (1.138), Ludwigslust-Parchim (1.016), Landkreis Leipzig (960), Prignitz (739), Oberspreewald-Lausitz (663), Neumarkt i.d. OPf. (651), Uckermark (602) – der Osten mit viel günstiger Fläche führt. Bayern hat mit 17.673 MW insgesamt die meiste Solarleistung (Dach und Freifläche ab 100 kW).

**Batteriespeicher** sind der stärkste Trend im Register: 6.342 MW in Planung neben 10.783 MW in Betrieb. Spitzenreiter Spree-Neiße (1.126 MW geplant – Lausitz, ehemalige Kohlestandorte mit starkem Netz), Soest (538), Görlitz (505), Landkreis Rostock (440), Schwarzwald-Baar-Kreis (303). Brandenburg allein plant 1.500 MW.

**Gaskraftwerke:** Im Register sind nur 385 MW Erdgas ab 100 kW in Planung (Potsdam 52, Duisburg 48, Rhein-Erft-Kreis 37, Berlin 21) – die großen Gaskraftwerke der Kraftwerksstrategie stehen dort noch nicht oder ohne Koordinate. Wo ein neues Kraftwerk sinnvoll wäre, lässt sich aus offenen Daten nicht seriös ableiten: Es hängt an Netzknoten, Gas- und Wasserstoffleitungen (Kernnetz nur als Bild veröffentlicht), Kühlwasser und Genehmigungslage. Plausible Suchräume sind laut Bestand die bisherigen Kohlestandorte (Lausitz, Rheinisches Revier, Ruhrgebiet), wo Netzanschlüsse frei werden – genau dort entstehen auch die großen Speicherprojekte.

## 6. Was für eine bessere Analyse fehlt

Windatlas des DWD, Windvorranggebiete der Regionalpläne, Solarpotenzialkataster (NRW, Hamburg, Berlin offen), weitere Zensus-Gitter (Heizungsart, Baujahr), Erreichbarkeit (Fahrzeit zu Arzt, Schule, Autobahn; INKAR ohne klare Lizenz), Breitband je Kreis (liegt im 100-m-Gitter vor, noch nicht auf Kreise gerechnet), Gesundheit (Krankenhausverzeichnis). Quellen und Lizenzen dazu in `docs/recherche/luecken-2026-12.md`.
