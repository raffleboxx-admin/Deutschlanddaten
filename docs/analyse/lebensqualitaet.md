# Lebensqualitäts-Index je Kreis (Stand 13. Dezember 2026)

Neu gerechnet am 13. Dezember 2026 mit den amtlichen Unfallzahlen je Kreis 2025 (Regionalstatistik) statt der Atlassummen 2024, die nur rund 92 % der Unfälle enthielten (in Niedersachsen 76 %). Dadurch änderten sich 375 Ränge, die meisten um wenige Plätze; am stärksten Schwabach (5 auf 38) und der Landkreis München (32 auf 12).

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
| Verkehrsunfälle je Kreis | Statistische Ämter des Bundes und der Länder, Regionalstatistik, Tabelle 46241-01-04-4 (tools/unfaelle/kreise.py) | dl-de/by-2-0 | 2025, Tabelle vom 30.09.2026 |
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
| Sicherheit | Straftaten je 100.000 Einwohner (`straftaten_je_100k`); Verkehrsunfälle mit Personenschaden je 100.000 Einwohner (`unfaelle_personen_je_100k`) | PKS 2025; Regionalstatistik 2025 |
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
| 2 | Hochtaunuskreis (Lkr.) | HE | **72** | 82 | 46 | 87 | 72 | 72 | 74 |
| 3 | Mainz-Bingen (Lkr.) | RP | **71** | 78 | 62 | 85 | 62 | 66 | 71 |
| 4 | Neustadt an der Weinstraße (Stadt) | RP | **69** | 63 | 99 | 32 | 78 | 71 | 73 |
| 5 | Kassel (Lkr.) | HE | **68** | 61 | 85 | 88 | 58 | 67 | 50 |
| 6 | München (Stadt) | BY | **67** | 75 | 1 | 34 | 96 | 99 | 97 |
| 7 | Kempten (Allgäu) (Stadt) | BY | **67** | 74 | 36 | 27 | 83 | 85 | 96 |
| 8 | Bergstraße (Lkr.) | HE | **66** | 76 | 46 | 89 | 65 | 68 | 54 |
| 9 | Rhein-Neckar-Kreis (Lkr.) | BW | **66** | 76 | 35 | 79 | 72 | 68 | 64 |
| 10 | Offenbach (Lkr.) | HE | **66** | 68 | 12 | 72 | 89 | 75 | 79 |
| 11 | Böblingen (Lkr.) | BW | **66** | 81 | 10 | 76 | 80 | 73 | 73 |
| 12 | München (Lkr.) | BY | **65** | 93 | 8 | 72 | 79 | 77 | 62 |
| 13 | Tuttlingen (Lkr.) | BW | **65** | 68 | 54 | 94 | 43 | 54 | 78 |
| 14 | Ludwigsburg (Lkr.) | BW | **65** | 84 | 19 | 78 | 78 | 72 | 58 |
| 15 | Enzkreis (Lkr.) | BW | **65** | 87 | 54 | 97 | 58 | 63 | 30 |
| 16 | Kaufbeuren (Stadt) | BY | **65** | 54 | 33 | 46 | 89 | 78 | 89 |
| 17 | Warendorf (Kr.) | NW | **65** | 55 | 80 | 47 | 64 | 55 | 87 |
| 18 | Göppingen (Lkr.) | BW | **65** | 70 | 44 | 83 | 65 | 66 | 60 |
| 19 | Coesfeld (Kr.) | NW | **64** | 75 | 73 | 51 | 58 | 52 | 78 |
| 20 | Ulm (Stadtkreis) | BW | **64** | 84 | 27 | 36 | 85 | 91 | 64 |
| 21 | Fürth (Lkr.) | BY | **64** | 92 | 57 | 97 | 57 | 52 | 30 |
| 22 | Remscheid (Stadt) | NW | **64** | 22 | 60 | 63 | 85 | 95 | 60 |
| 23 | Wetteraukreis (Lkr.) | HE | **64** | 75 | 32 | 84 | 54 | 47 | 92 |
| 24 | Schwarzwald-Baar-Kreis (Lkr.) | BW | **64** | 63 | 51 | 85 | 58 | 64 | 64 |
| 25 | Märkischer Kreis (Kr.) | NW | **64** | 35 | 90 | 60 | 59 | 70 | 68 |

## Schluss (Rang 376–400)

| Rang | Kreis | Land | Index | Eink. | Wohnk. | Sich. | Nahv. | ÖPNV | Netz |
|---|---|---|---|---|---|---|---|---|---|
| 376 | Saale-Holzland-Kreis (Lkr.) | TH | **35** | 41 | 77 | 44 | 26 | 16 | 5 |
| 377 | Neuburg-Schrobenhausen (Lkr.) | BY | **34** | 79 | 28 | 55 | 11 | 13 | 18 |
| 378 | Teltow-Fläming (Lkr.) | BB | **34** | 37 | 35 | 43 | 35 | 35 | 16 |
| 379 | Burgenlandkreis (Lkr.) | ST | **33** | 16 | 77 | 33 | 26 | 41 | 7 |
| 380 | Uckermark (Lkr.) | BB | **33** | 4 | 60 | 52 | 16 | 47 | 18 |
| 381 | Unstrut-Hainich-Kreis (Lkr.) | TH | **33** | 14 | 66 | 57 | 29 | 26 | 5 |
| 382 | Salzlandkreis (Lkr.) | ST | **33** | 10 | 80 | 41 | 29 | 31 | 4 |
| 383 | Wittmund (Lkr.) | NI | **32** | 51 | 54 | 46 | 15 | 8 | 19 |
| 384 | Mecklenburgische Seenplatte (Lkr.) | MV | **32** | 12 | 69 | 52 | 19 | 28 | 13 |
| 385 | Saalekreis (Lkr.) | ST | **32** | 26 | 73 | 26 | 18 | 39 | 11 |
| 386 | Eifelkreis Bitburg-Prüm (Lkr.) | RP | **32** | 74 | 62 | 47 | 1 | 6 | 0 |
| 387 | Elbe-Elster (Lkr.) | BB | **32** | 20 | 80 | 66 | 8 | 14 | 2 |
| 388 | Anhalt-Bitterfeld (Lkr.) | ST | **31** | 18 | 73 | 27 | 31 | 34 | 3 |
| 389 | Saale-Orla-Kreis (Lkr.) | TH | **31** | 33 | 77 | 35 | 13 | 10 | 17 |
| 390 | Nordhausen (Lkr.) | TH | **30** | 11 | 62 | 52 | 39 | 14 | 4 |
| 391 | Weimarer Land (Lkr.) | TH | **30** | 40 | 66 | 49 | 7 | 16 | 1 |
| 392 | Jerichower Land (Lkr.) | ST | **28** | 24 | 87 | 27 | 20 | 11 | 2 |
| 393 | Sömmerda (Lkr.) | TH | **28** | 26 | 66 | 67 | 7 | 0 | 4 |
| 394 | Prignitz (Lkr.) | BB | **28** | 11 | 87 | 43 | 12 | 0 | 12 |
| 395 | Wittenberg (Lkr.) | ST | **28** | 22 | 87 | 24 | 16 | 12 | 5 |
| 396 | Aurich (Lkr.) | NI | **28** | 32 | 35 | 34 | 23 | 5 | 36 |
| 397 | Kyffhäuserkreis (Lkr.) | TH | **28** | 10 | 73 | 55 | 16 | 11 | 0 |
| 398 | Mansfeld-Südharz (Lkr.) | ST | **26** | 6 | 69 | 49 | 12 | 17 | 2 |
| 399 | Vorpommern-Greifswald (Lkr.) | MV | **26** | 9 | 46 | 33 | 24 | 22 | 19 |
| 400 | Ostprignitz-Ruppin (Lkr.) | BB | **24** | 17 | 54 | 17 | 9 | 28 | 17 |

## Kreise und Städte ab 500.000 Einwohnern

| Rang | Kreis | Land | Index | Eink. | Wohnk. | Sich. | Nahv. | ÖPNV | Netz |
|---|---|---|---|---|---|---|---|---|---|
| 6 | München (Stadt) | BY | **67** | 75 | 1 | 34 | 96 | 99 | 97 |
| 9 | Rhein-Neckar-Kreis (Lkr.) | BW | **66** | 76 | 35 | 79 | 72 | 68 | 64 |
| 14 | Ludwigsburg (Lkr.) | BW | **65** | 84 | 19 | 78 | 78 | 72 | 58 |
| 41 | Esslingen (Lkr.) | BW | **62** | 79 | 11 | 83 | 83 | 74 | 40 |
| 54 | Stuttgart (Stadtkreis) | BW | **60** | 63 | 4 | 48 | 96 | 86 | 66 |
| 62 | Düsseldorf (Stadt) | NW | **59** | 57 | 13 | 9 | 95 | 99 | 82 |
| 77 | Frankfurt am Main (Stadt) | HE | **58** | 56 | 0 | 9 | 97 | 98 | 87 |
| 91 | Nürnberg (Stadt) | BY | **57** | 31 | 7 | 34 | 95 | 97 | 78 |
| 101 | Hamburg (Stadt) | HH | **56** | 46 | 7 | 11 | 89 | 92 | 93 |
| 102 | Essen (Stadt) | NW | **56** | 10 | 23 | 35 | 93 | 96 | 81 |
| 109 | Recklinghausen (Kr.) | NW | **56** | 14 | 46 | 42 | 78 | 79 | 76 |
| 137 | Berlin (Stadt) | BE | **54** | 15 | 9 | 14 | 96 | 98 | 93 |
| 157 | Rhein-Sieg-Kreis (Kr.) | NW | **53** | 56 | 33 | 47 | 65 | 70 | 47 |
| 181 | Bremen (Stadt) | HB | **52** | 13 | 7 | 12 | 94 | 90 | 95 |
| 199 | Köln (Stadt) | NW | **51** | 42 | 3 | 2 | 93 | 86 | 79 |
| 212 | Leipzig (Stadt) | SN | **50** | 8 | 16 | 28 | 89 | 89 | 70 |
| 222 | Dresden (Stadt) | SN | **49** | 20 | 16 | 19 | 88 | 93 | 60 |
| 227 | Region Hannover (Lkr.) | NI | **49** | 27 | 21 | 9 | 73 | 73 | 91 |
| 241 | Dortmund (Stadt) | NW | **48** | 3 | 17 | 32 | 92 | 92 | 55 |
| 275 | Duisburg (Stadt) | NW | **45** | 0 | 16 | 22 | 89 | 93 | 52 |
| 284 | Städteregion Aachen (Kr.) | NW | **45** | 14 | 10 | 23 | 78 | 82 | 62 |

## Länder (Mittel der Kreise, nach Einwohnern gewichtet)

| Land | Index | Eink. | Wohnk. | Sich. | Nahv. | ÖPNV | Netz |
|---|---|---|---|---|---|---|---|
| BW | **57** | 71 | 28 | 68 | 64 | 62 | 49 |
| HE | **57** | 57 | 35 | 60 | 65 | 65 | 59 |
| HH | **56** | 46 | 7 | 11 | 89 | 92 | 93 |
| NW | **55** | 36 | 43 | 37 | 74 | 74 | 65 |
| BE | **54** | 15 | 9 | 14 | 96 | 98 | 93 |
| RP | **53** | 54 | 57 | 54 | 46 | 49 | 60 |
| SH | **52** | 51 | 28 | 34 | 51 | 57 | 92 |
| BY | **52** | 76 | 41 | 56 | 50 | 46 | 44 |
| HB | **52** | 11 | 10 | 12 | 93 | 90 | 96 |
| NI | **49** | 43 | 48 | 33 | 50 | 45 | 76 |
| SL | **47** | 24 | 40 | 46 | 57 | 65 | 49 |
| SN | **47** | 24 | 63 | 49 | 55 | 58 | 32 |
| TH | **40** | 26 | 61 | 58 | 39 | 37 | 18 |
| BB | **40** | 33 | 44 | 44 | 39 | 46 | 32 |
| MV | **40** | 19 | 51 | 47 | 29 | 39 | 52 |
| ST | **37** | 17 | 67 | 27 | 40 | 44 | 29 |

Städte gegen Landkreise (Mittel): {'index': (54, 49), 'Einkommen und Arbeit': (28, 57), 'Wohnkosten': (27, 57), 'Sicherheit': (26, 58), 'Nahversorgung': (84, 39), 'Nahverkehr': (86, 39), 'Internet': (72, 43)}
Kreise mit fehlenden Bereichen: []
Deutschland gesamt (Einwohner gewichtet): {'oepnv_pct': 66.4, 'gigabit_pct': np.float64(78.3), 'nah_supermarkt_pct': 83.9, 'nah_arzt_pct': 76.6, 'mietlast_pct': 11.3}


## Muster

- **Vorn liegen gut angebundene Landkreise und Mittelstädte im Umland großer Zentren** (Rhein-Pfalz-Kreis, Hochtaunus, Mainz-Bingen, Bergstraße, Böblingen, Fürth): Dort kommen hohe Einkommen und wenige Straftaten mit ordentlicher Versorgung zusammen. Auch der Erste liegt nicht überall vorn: Sein schwächster Bereich (Nahverkehr) steht bei 62.
- **Großstädte liegen im Mittelfeld:** Bei Versorgung, Nahverkehr und Internet ganz vorn, bei Wohnkosten und Sicherheit ganz hinten. München (Rang 6) ist die einzige Stadt ab 500.000 Einwohnern unter den ersten 25, getragen von hohen Einkommen.
- **Hinten liegen dünn besiedelte Landkreise im Osten und Norden** (Ostprignitz-Ruppin, Vorpommern-Greifswald, Mansfeld-Südharz, Kyffhäuserkreis, Aurich, Wittenberg): niedrige Einkommen, kaum Nahverkehr, lückenhafte Versorgung im Quadratkilometer, oft wenig Gigabit. Bei den Wohnkosten liegen sie dagegen vorn.
- Die Länder liegen enger beieinander als die Kreise (37 bis 57). Innerhalb der Flächenländer liegen zwischen dem besten und dem schwächsten Kreis 17 (Schleswig-Holstein) bis 44 Indexpunkte (Rheinland-Pfalz).
