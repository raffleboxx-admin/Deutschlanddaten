# Lebensqualitäts-Index je Kreis (Stand 13. Dezember 2026)

Eigene Bewertung des Projekts, auf Wunsch des Nutzers erstellt. Sie fasst Kennzahlen, die das Projekt schon führt, zu einem Index von 0 bis 100 für jeden der 400 Kreise und kreisfreien Städte zusammen. Alle Zahlen erzeugt `python3 tools/analyse/lebensqualitaet.py` neu; die vollständige Tabelle mit Rang, Index, Bereichen und allen Rohwerten steht in `docs/analyse/lebensqualitaet.csv`.

## Quellen und Lizenzen

Die Namensnennung der Ausgangsdaten gilt auch für den Index und jede Weitergabe der Tabelle. Einzelheiten zu Stand und Grenzen jeder Quelle: [Quellen](https://lagebild-dah.pages.dev/quellen.html#lebensqualitaet).

| Daten | Herausgeber | Lizenz | Stand |
|---|---|---|---|
| Einkommen je Kreis | Arbeitskreis „Volkswirtschaftliche Gesamtrechnungen der Länder“ im Auftrag der Statistischen Ämter des Bundes und der Länder, Reihe 2, Kreisergebnisse Band 3 | Vervielfältigung und Verbreitung mit Quellenangabe gestattet | Jahr 2024, Berechnungsstand August 2025, erschienen im November 2026; erscheint jährlich |
| Arbeit und Wirtschaft im Kreis | Statistische Ämter des Bundes und der Länder, Regionalstatistik · www.regionalstatistik.de; Arbeitslose aus der Arbeitsmarktstatistik der Bundesagentur für Arbeit, Beschäftigte aus der Beschäftigungsstatistik, Betriebe a | dl-de/by-2-0 | Tabellen 13211-02-05-4 (Arbeitslose, Jahresdurchschnitt 2025), 13111-01-03-4 und 13111-02-02-4 (Beschäftigte am Arbeits- |
| Wohnen je Kreis | Statistische Ämter des Bundes und der Länder, Zensus 2022, Regionaltabelle „Gebäude und Wohnungen“ | dl-de/by-2-0 | Stichtag 15. Mai 2022 |
| Kriminalität | PKS Bundeskriminalamt, Tabelle 01 „Fälle – ausgewählte Straftaten“, Bereich Kreise | dl-de/by-2-0 | Berichtsjahr 2025 (Version 1.1 vom 1. April 2026), Vergleich mit Berichtsjahr 2019 (Version 1.0 vom 4. Februar 2020) |
| Bevölkerung je Kreis | Einwohnerzahlen, die das Bundeskriminalamt seiner Häufigkeitszahl zugrunde legt (Fortschreibung der Statistischen Ämter) | dl-de/by-2-0 | Wie in den PKS-Tabellen 2025 und 2019 |
| Verkehrsunfälle je Kreis | Unfallatlas der Statistischen Ämter des Bundes und der Länder; Kreissummen aus den Unfallorten 2024 gezählt (tools/unfaelle/build.py) | dl-de/by-2-0 | 2024 |
| Einrichtungen im Umfeld | © OpenStreetMap-Mitwirkende · www.openstreetmap.org/copyright; Auszug Deutschland von Geofabrik | ODbL | Auszug vom 9. Dezember 2026; wird von Hand erneuert |
| Haltestellen und Abfahrten | DELFI e. V., Soll-Fahrplandaten Deutschland, als GTFS aufbereitet von gtfs.de | CC BY 4.0 | Wöchentlich; gezählt an einem Dienstag, Samstag und Sonntag |
| Festnetz-Internet | Breitbandatlas / Gigabit-Grundbuch, Bundesnetzagentur · gigabitgrundbuch.bund.de; Gitter: © GeoBasis-DE / BKG | dl-de/by-2-0 | 30. Juni 2026; die Bundesnetzagentur veröffentlicht halbjährlich |
| Nachbarschaft im 1-km-Gitter | Statistische Ämter des Bundes und der Länder, Zensus 2022 | dl-de/by-2-0 | Stichtag 15. Mai 2022 |

## So ist der Index gebaut

Sechs Bereiche, alle gleich gewichtet:

| Bereich | Kennzahlen (Rohwert in der CSV) | Quelle, Stand |
|---|---|---|
| Einkommen und Arbeit | verfügbares Einkommen je Einwohner (`einkommen_eur`); Arbeitslosenquote (`arbeitslos_pct`) | VGR der Länder 2024; Bundesagentur für Arbeit 2025 |
| Wohnkosten | Kaltmiete für 40 m² im Jahr in % des verfügbaren Einkommens je Einwohner (`mietlast_pct`) | Zensus 2022 (Bestandsmiete), Einkommen 2024 |
| Sicherheit | Straftaten je 100.000 Einwohner (`straftaten_je_100k`); Verkehrsunfälle mit Personenschaden je 100.000 Einwohner (`unfaelle_personen_je_100k`) | PKS 2025; Unfallatlas 2024 |
| Nahversorgung | Anteil der Einwohner, in deren Quadratkilometer oder einem angrenzenden ein Supermarkt, eine Apotheke, eine Arztpraxis, eine Kita, eine Schule liegt (je eine Kennzahl, `nah_*_pct`) | OpenStreetMap Dezember 2026, Einwohner Zensus 2022 (1-km-Gitter) |
| Nahverkehr | Anteil der Einwohner in Quadratkilometern mit mindestens 100 Abfahrten am Werktag (`oepnv_pct`) | DELFI-Soll-Fahrplan Dezember 2026 (gtfs.de), Zensus 2022 |
| Internet | Haushalte mit mindestens 1.000 Mbit/s im Festnetz, nach Einwohnern gewichtet (`gigabit_pct`) | Breitbandatlas Juni 2026, Zensus 2022 |

Rechenweg: Jede Kennzahl wird in einen Perzentilrang unter den 400 Kreisen umgerechnet (100 = günstigster Wert, 0 = ungünstigster). Ein Bereich ist der Mittelwert seiner Kennzahlen, der Index der Mittelwert der sechs Bereiche. Ein Index von 60 heißt also: Der Kreis liegt über alle Bereiche gemittelt vor rund 60 % der Kreise. Er sagt nicht, dass es sich dort zu 60 % gut lebt.

## Was der Index nicht kann

- **Er ist eine Setzung.** Welche Bereiche zählen und wie schwer, entscheidet jeder anders. Wer kein Auto hat, gewichtet den Nahverkehr höher; wer Ruhe sucht, die Dichte niedriger. Die CSV enthält alle Bereiche einzeln, damit jeder selbst gewichten kann.
- **Es fehlt viel:** Natur und Grün, Luft, Lärm, Klima und Hitze, Ärzte laut amtlichem Verzeichnis, Qualität von Schulen und Kitas, Kultur, Wohnungsangebot und Neuvertragsmieten, Wege zur Arbeit. Dafür hat das Projekt keine bundesweiten Kreisdaten.
- **Städte und Land messen sich ungleich.** Nahversorgung, Nahverkehr und Internet bevorzugen dichte Städte, Einkommen, Wohnkosten und Sicherheit die Landkreise (Mittel der Bereiche: Städte 28/27/28/84/86/72, Landkreise 57/57/57/39/39/43). Der Index gleicht das nur durch gleiche Gewichte aus.
- **Straftaten am Tatort:** Städte mit vielen Pendlern, Besuchern und Bahnhöfen schneiden schlechter ab, ohne dass Bewohner häufiger betroffen sein müssen.
- **Miete ist Bestandsmiete von 2022:** Wer heute neu mietet, zahlt in gefragten Kreisen deutlich mehr; teure Kreise wirken dadurch günstiger, als sie für Zuziehende sind.
- **OpenStreetMap ist unvollständig,** besonders bei Arztpraxen; die Lage gilt nur auf den Quadratkilometer genau.
- **Rangabstände sind klein:** Zwischen Rang 50 und Rang 150 liegen oft nur wenige Indexpunkte. Einzelne Ränge nicht überbewerten.
- **Ganzer Kreis:** Innerhalb eines Kreises liegen große Unterschiede. Für eine Adresse gilt die Ortsauskunft; dort vergibt das Projekt weiterhin keine Note.
- Bewertet werden Lagen, keine Menschen; keine Angabe über Bewohner (§ 37a BDSG ist nicht berührt, es gibt keinen Wert je Person oder Adresse).

Deutschland gesamt, nach Einwohnern gewichtet: 66 % der Einwohner leben in einem Quadratkilometer mit mindestens 100 Abfahrten am Werktag, 78 % der Haushalte können Gigabit buchen, 84 % haben einen Supermarkt im eigenen oder angrenzenden Quadratkilometer, 77 % eine Arztpraxis; 40 m² Kaltmiete kosten im Mittel 11 % des verfügbaren Einkommens je Einwohner.

Spalten der Tabellen: Index und Bereiche als Perzentilrang 0–100. Eink. = Einkommen und Arbeit, Wohnk. = Wohnkosten, Sich. = Sicherheit, Nahv. = Nahversorgung, ÖPNV = Nahverkehr, Netz = Internet.

## Spitze (Rang 1–25)

| Rang | Kreis | Land | Index | Eink. | Wohnk. | Sich. | Nahv. | ÖPNV | Netz |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Rhein-Pfalz-Kreis (Lkr.) | RP | **76** | 84 | 69 | 79 | 77 | 62 | 86 |
| 2 | Hochtaunuskreis (Lkr.) | HE | **72** | 82 | 46 | 86 | 72 | 72 | 74 |
| 3 | Mainz-Bingen (Lkr.) | RP | **71** | 78 | 62 | 86 | 62 | 66 | 71 |
| 4 | Neustadt an der Weinstraße (Stadt) | RP | **69** | 63 | 99 | 30 | 78 | 71 | 73 |
| 5 | Schwabach (Stadt) | BY | **68** | 78 | 51 | 84 | 80 | 78 | 40 |
| 6 | München (Stadt) | BY | **68** | 75 | 1 | 36 | 96 | 99 | 97 |
| 7 | Kassel (Lkr.) | HE | **67** | 61 | 85 | 82 | 58 | 67 | 50 |
| 8 | Kempten (Allgäu) (Stadt) | BY | **67** | 74 | 36 | 26 | 83 | 85 | 96 |
| 9 | Rhein-Neckar-Kreis (Lkr.) | BW | **66** | 76 | 35 | 82 | 72 | 68 | 64 |
| 10 | Offenbach (Lkr.) | HE | **66** | 68 | 12 | 74 | 89 | 75 | 79 |
| 11 | Bergstraße (Lkr.) | HE | **66** | 76 | 46 | 86 | 65 | 68 | 54 |
| 12 | Böblingen (Lkr.) | BW | **66** | 81 | 10 | 77 | 80 | 73 | 73 |
| 13 | Kaufbeuren (Stadt) | BY | **66** | 54 | 33 | 50 | 89 | 78 | 89 |
| 14 | Warendorf (Kr.) | NW | **65** | 55 | 80 | 51 | 64 | 55 | 87 |
| 15 | Mainz (Stadt) | RP | **65** | 59 | 2 | 56 | 98 | 97 | 77 |
| 16 | Tuttlingen (Lkr.) | BW | **65** | 68 | 54 | 93 | 43 | 54 | 78 |
| 17 | Enzkreis (Lkr.) | BW | **65** | 87 | 54 | 96 | 58 | 63 | 30 |
| 18 | Osterholz (Lkr.) | NI | **65** | 76 | 51 | 80 | 49 | 42 | 91 |
| 19 | Hof (Stadt) | BY | **65** | 20 | 87 | 26 | 83 | 75 | 96 |
| 20 | Fürth (Lkr.) | BY | **64** | 92 | 57 | 97 | 57 | 52 | 30 |
| 21 | Aschaffenburg (Lkr.) | BY | **64** | 81 | 60 | 95 | 55 | 53 | 43 |
| 22 | Ludwigsburg (Lkr.) | BW | **64** | 84 | 19 | 74 | 78 | 72 | 58 |
| 23 | Coesfeld (Kr.) | NW | **64** | 75 | 73 | 47 | 58 | 52 | 78 |
| 24 | Schwarzwald-Baar-Kreis (Lkr.) | BW | **64** | 63 | 51 | 84 | 58 | 64 | 64 |
| 25 | Märkischer Kreis (Kr.) | NW | **64** | 35 | 90 | 58 | 59 | 70 | 68 |

## Schluss (Rang 376–400)

| Rang | Kreis | Land | Index | Eink. | Wohnk. | Sich. | Nahv. | ÖPNV | Netz |
|---|---|---|---|---|---|---|---|---|---|
| 376 | Dahme-Spreewald (Lkr.) | BB | **34** | 56 | 23 | 21 | 30 | 33 | 41 |
| 377 | Neuburg-Schrobenhausen (Lkr.) | BY | **34** | 79 | 28 | 52 | 11 | 13 | 18 |
| 378 | Unstrut-Hainich-Kreis (Lkr.) | TH | **33** | 14 | 66 | 59 | 29 | 26 | 5 |
| 379 | Saalekreis (Lkr.) | ST | **33** | 26 | 73 | 32 | 18 | 39 | 11 |
| 380 | Burgenlandkreis (Lkr.) | ST | **33** | 16 | 77 | 30 | 26 | 41 | 7 |
| 381 | Elbe-Elster (Lkr.) | BB | **33** | 20 | 80 | 72 | 8 | 14 | 2 |
| 382 | Teltow-Fläming (Lkr.) | BB | **32** | 37 | 35 | 35 | 35 | 35 | 16 |
| 383 | Eifelkreis Bitburg-Prüm (Lkr.) | RP | **32** | 74 | 62 | 50 | 1 | 6 | 0 |
| 384 | Mecklenburgische Seenplatte (Lkr.) | MV | **32** | 12 | 69 | 48 | 19 | 28 | 13 |
| 385 | Anhalt-Bitterfeld (Lkr.) | ST | **31** | 18 | 73 | 29 | 31 | 34 | 3 |
| 386 | Wittmund (Lkr.) | NI | **31** | 51 | 54 | 41 | 15 | 8 | 19 |
| 387 | Uckermark (Lkr.) | BB | **31** | 4 | 60 | 43 | 16 | 47 | 18 |
| 388 | Brandenburg an der Havel (Stadt) | BB | **31** | 6 | 28 | 15 | 67 | 71 | 0 |
| 389 | Saale-Orla-Kreis (Lkr.) | TH | **30** | 33 | 77 | 32 | 13 | 10 | 17 |
| 390 | Weimarer Land (Lkr.) | TH | **30** | 40 | 66 | 52 | 7 | 16 | 1 |
| 391 | Jerichower Land (Lkr.) | ST | **30** | 24 | 87 | 36 | 20 | 11 | 2 |
| 392 | Nordhausen (Lkr.) | TH | **29** | 11 | 62 | 45 | 39 | 14 | 4 |
| 393 | Sömmerda (Lkr.) | TH | **29** | 26 | 66 | 70 | 7 | 0 | 4 |
| 394 | Aurich (Lkr.) | NI | **28** | 32 | 35 | 36 | 23 | 5 | 36 |
| 395 | Mansfeld-Südharz (Lkr.) | ST | **28** | 6 | 69 | 60 | 12 | 17 | 2 |
| 396 | Wittenberg (Lkr.) | ST | **28** | 22 | 87 | 24 | 16 | 12 | 5 |
| 397 | Kyffhäuserkreis (Lkr.) | TH | **27** | 10 | 73 | 54 | 16 | 11 | 0 |
| 398 | Vorpommern-Greifswald (Lkr.) | MV | **26** | 9 | 46 | 35 | 24 | 22 | 19 |
| 399 | Prignitz (Lkr.) | BB | **25** | 11 | 87 | 25 | 12 | 0 | 12 |
| 400 | Ostprignitz-Ruppin (Lkr.) | BB | **24** | 17 | 54 | 16 | 9 | 28 | 17 |

## Kreise und Städte ab 500.000 Einwohnern

| Rang | Kreis | Land | Index | Eink. | Wohnk. | Sich. | Nahv. | ÖPNV | Netz |
|---|---|---|---|---|---|---|---|---|---|
| 6 | München (Stadt) | BY | **68** | 75 | 1 | 36 | 96 | 99 | 97 |
| 9 | Rhein-Neckar-Kreis (Lkr.) | BW | **66** | 76 | 35 | 82 | 72 | 68 | 64 |
| 22 | Ludwigsburg (Lkr.) | BW | **64** | 84 | 19 | 74 | 78 | 72 | 58 |
| 36 | Esslingen (Lkr.) | BW | **62** | 79 | 11 | 85 | 83 | 74 | 40 |
| 61 | Düsseldorf (Stadt) | NW | **59** | 57 | 13 | 9 | 95 | 99 | 82 |
| 63 | Stuttgart (Stadtkreis) | BW | **59** | 63 | 4 | 41 | 96 | 86 | 66 |
| 72 | Frankfurt am Main (Stadt) | HE | **59** | 56 | 0 | 13 | 97 | 98 | 87 |
| 100 | Hamburg (Stadt) | HH | **56** | 46 | 7 | 10 | 89 | 92 | 93 |
| 114 | Essen (Stadt) | NW | **55** | 10 | 23 | 28 | 93 | 96 | 81 |
| 115 | Recklinghausen (Kr.) | NW | **55** | 14 | 46 | 39 | 78 | 79 | 76 |
| 125 | Nürnberg (Stadt) | BY | **55** | 31 | 7 | 21 | 95 | 97 | 78 |
| 131 | Berlin (Stadt) | BE | **55** | 15 | 9 | 17 | 96 | 98 | 93 |
| 151 | Rhein-Sieg-Kreis (Kr.) | NW | **53** | 56 | 33 | 49 | 65 | 70 | 47 |
| 180 | Bremen (Stadt) | HB | **52** | 13 | 7 | 12 | 94 | 90 | 95 |
| 200 | Köln (Stadt) | NW | **51** | 42 | 3 | 2 | 93 | 86 | 79 |
| 217 | Leipzig (Stadt) | SN | **50** | 8 | 16 | 28 | 89 | 89 | 70 |
| 225 | Region Hannover (Lkr.) | NI | **49** | 27 | 21 | 9 | 73 | 73 | 91 |
| 233 | Dresden (Stadt) | SN | **49** | 20 | 16 | 15 | 88 | 93 | 60 |
| 243 | Dortmund (Stadt) | NW | **48** | 3 | 17 | 29 | 92 | 92 | 55 |
| 272 | Duisburg (Stadt) | NW | **46** | 0 | 16 | 23 | 89 | 93 | 52 |
| 280 | Städteregion Aachen (Kr.) | NW | **45** | 14 | 10 | 25 | 78 | 82 | 62 |

## Länder (Mittel der Kreise, nach Einwohnern gewichtet)

| Land | Index | Eink. | Wohnk. | Sich. | Nahv. | ÖPNV | Netz |
|---|---|---|---|---|---|---|---|
| HE | **57** | 57 | 35 | 60 | 65 | 65 | 59 |
| BW | **57** | 71 | 28 | 67 | 64 | 62 | 49 |
| HH | **56** | 46 | 7 | 10 | 89 | 92 | 93 |
| BE | **55** | 15 | 9 | 17 | 96 | 98 | 93 |
| NW | **55** | 36 | 43 | 36 | 74 | 74 | 65 |
| RP | **54** | 54 | 57 | 57 | 46 | 49 | 60 |
| HB | **52** | 11 | 10 | 10 | 93 | 90 | 96 |
| BY | **52** | 76 | 41 | 53 | 50 | 46 | 44 |
| SH | **52** | 51 | 28 | 29 | 51 | 57 | 92 |
| NI | **50** | 43 | 48 | 41 | 50 | 45 | 76 |
| SL | **48** | 24 | 40 | 51 | 57 | 65 | 49 |
| SN | **46** | 24 | 63 | 43 | 55 | 58 | 32 |
| TH | **40** | 26 | 61 | 56 | 39 | 37 | 18 |
| MV | **39** | 19 | 51 | 47 | 29 | 39 | 52 |
| BB | **39** | 33 | 44 | 40 | 39 | 46 | 32 |
| ST | **38** | 17 | 67 | 31 | 40 | 44 | 29 |


## Muster

- **Vorn liegen gut angebundene Landkreise und Mittelstädte im Umland großer Zentren** (Rhein-Pfalz-Kreis, Hochtaunus, Mainz-Bingen, Bergstraße, Böblingen, Fürth): Dort kommen hohe Einkommen und wenige Straftaten mit ordentlicher Versorgung zusammen. Auch der Erste liegt nicht überall vorn: Sein schwächster Bereich (Nahverkehr) steht bei 62.
- **Großstädte liegen im Mittelfeld:** Bei Versorgung, Nahverkehr und Internet ganz vorn, bei Wohnkosten und Sicherheit ganz hinten. München (Rang 6) ist die einzige Großstadt unter den ersten 25, getragen von hohen Einkommen.
- **Hinten liegen dünn besiedelte Landkreise im Osten und Norden** (Prignitz, Ostprignitz-Ruppin, Vorpommern-Greifswald, Kyffhäuserkreis, Mansfeld-Südharz): niedrige Einkommen, kaum Nahverkehr, lückenhafte Versorgung im Quadratkilometer, oft wenig Gigabit. Bei den Wohnkosten liegen sie dagegen vorn.
- Die Länder liegen enger beieinander als die Kreise (38 bis 57). Innerhalb der Flächenländer liegen zwischen dem besten und dem schwächsten Kreis 14 (Schleswig-Holstein) bis 44 Indexpunkte (Rheinland-Pfalz).
