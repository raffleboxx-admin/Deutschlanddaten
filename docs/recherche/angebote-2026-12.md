# Aktuelle Miet- und Kaufangebote mit Adresse (Recherche 15. Dezember 2026)

Frage des Nutzers: Lassen sich aktuelle Miet- und Kaufangebote mit Adresse zeigen, dazu Objekte aus Insolvenz und Zwangsversteigerung? Geprüft wurde an der Primärquelle: Nutzungsbedingungen, Impressum, robots.txt, Rechtstext oder Lizenz im Katalog, bei Datensätzen auch ein Abruf.

Ergebnis vorweg: Es gibt **keine offene, bundesweite Quelle für Inserate**. Portale und Landesbetriebe verbieten die Übernahme in eigene Datenbanken oder geben keine Lizenz. Offen sind nur kommunale und regionale Flächenbörsen (Gewerbeflächen, Baugrundstücke, Leerstand, Baulücken), jeweils für einzelne Orte.

## Nicht zulässig oder ohne Lizenz (nur Verweis möglich)

| Quelle | Inhalt | Bedingung (Wortlaut) | Urteil |
|---|---|---|---|
| ImmoScout24 | Inserate mit Adresse | „Die Reproduktion oder Modifikation ganz oder teilweise ohne schriftliche Genehmigung durch ImmobilienScout24 ist untersagt.“ ([AGB](https://www.immobilienscout24.de/agb/)); API nur für Geschäftskunden mit Vertrag ([API-Bedingungen](https://api.immobilienscout24.de/terms-of-use/)) | nicht zulässig |
| Kleinanzeigen | Inserate | untersagt, „Inhalte von Kleinanzeigen ohne vorherige Einwilligung … zu vervielfältigen, öffentlich zugänglich zu machen, zu verbreiten“ ([Nutzungsbedingungen](https://themen.kleinanzeigen.de/nutzungsbedingungen/)) | nicht zulässig |
| Immowelt | Inserate | AGB nicht abrufbar (403), keine Lizenz; robots.txt sperrt Suche und Karte | nicht zulässig (keine Lizenz) |
| inberlinwohnen.de (landeseigene Wohnungsunternehmen Berlin) | Wohnungen mit Adresse | AGB § 7 Abs. 2: Daten „weder ganz noch teilweise zum Aufbau einer eigenen Datenbank … verwenden“; „eine Weiterveröffentlichung … ist verboten“ ([AGB](https://www.inberlinwohnen.de/nutzungsbedingungen)) | nicht zulässig |
| BImA, Immobilienportal (immobilienportal.bundesimmobilien.de) | Kauf- und Mietangebote des Bundes | keine Lizenz für Inhalte; Nutzungsbedingungen betreffen nur das Kundenportal; kein Feed, nichts auf GovData | ohne Lizenz nicht zulässig; Link möglich, Anfrage an die BImA denkbar |
| Immobilien Freistaat Bayern | Angebote | „Vervielfältigung oder Verwendung solcher Seiten … nur nach vorheriger Genehmigung“ ([Impressum](https://www.immobilien.bayern.de/impressum/index.html)) | nicht zulässig |
| BLB NRW | Angebote mit Adresse | „Verwertung, Einspeicherung oder Verarbeitung in Datensysteme … ohne Zustimmung … unzulässig“ ([Impressum](https://www.blb.nrw.de/impressum)) | nicht zulässig |
| BIM Berlin, SIB Sachsen, LIG Hamburg, DB/BEV, SAGA | Angebote | keine Lizenz gefunden oder Seite nicht erreichbar | unklar, nur Link |
| ZVG-Portal (Zwangsversteigerungen) | Termine mit Objektadresse | Nutzung nur nach Genehmigung; robots.txt sperrt `showZvg`, `showAll`, `showAnhang` (unverändert); kein Land veröffentlicht Termine als offene Daten | nicht zulässig; Verweis besteht schon (`lib/zwangsversteigerung.js`) |
| Insolvenzbekanntmachungen | Verfahren, keine Verkaufsangebote | robots.txt `Disallow: /`; § 2 InsBekV beschränkt Abrufe nach zwei Wochen auf gezielte Suche, § 3 Löschfristen; systematisches Sammeln widerspräche dem Schutzzweck | nicht zulässig. Verkäufe durch Insolvenzverwalter: keine zentrale offene Quelle gefunden |

## Offen und einbaubar (einzelne Orte)

| Quelle | Inhalt | Lizenz | Abruf (15.12.2026) |
|---|---|---|---|
| Gelsenkirchen: Gewerbe-Leerstand | 563 nicht vermietete Laden-, Büro- und Gewerbeeinheiten mit Straße, Hausnummer, PLZ, Lage | dl-de/zero-2-0 | OGC API Features `maps.gelsenkirchen.de/geoserver/infrastrukturdatenbank/ogc/features/v1/collections/gewerbe-leerstand/items?f=json` (geladen, geändert 13.10.2026) |
| Rhein-Kreis Neuss: Gewerbeflächen | 5.377 Flächen, davon 32 verfügbar oder Option (sofort, bis 2 Jahre, 2–5 Jahre), Größe, Gewerbegebiet, 29 mit Exposé-Link | dl-de/zero-2-0 | `opendata.rhein-kreis-neuss.de/api/v2/catalog/datasets/rhein-kreis-neuss-gewerbeflachen/exports/json` (geladen, täglich aktualisiert) |
| Dormagen: freie Gewerbeflächen | Beschreibungstexte | dl-de/zero-2-0 | Export wie oben, Stand 2023 |
| Saarland (gwSaar): verfügbare freie Gewerbeflächen | Fläche, Gewerbegebiet, Gemeinde, Größe | CC BY 4.0 | WFS im Geoportal Saarland, Capabilities am 15.12.2026 ohne Antwort |
| Ludwigslust-Parchim und Schwerin: angebotene Gewerbeflächen | Umrisse, Name, Größe | dl-de/by-2-0 | WFS `geoportal.kreis-lup.de/ows/gdimrh/gewerbeflaechen-lup` und `…-sn`: Abfrage mit Katalogadresse ergab Fehlermeldung. Am 16.12.2026 erneut geprüft: Typname `ms:Gewerbeflaechen` stimmt, GetFeature in WFS 1.0, 1.1 und 2.0 meldet „msPostGISLayerGetItems(): Query error“, auch die Karte (WMS) ist leer, ebenso `gewerbegebiete-sn`. Der Fehler liegt beim Dienst; der Bauer prüft wieder |
| Kreis Kleve (Kleve, Kevelaer, Straelen, Uedem): kommunale Verkaufsgrundstücke | Baugrundstücke mit Vermarktungsstand | dl-de/zero-2-0 | WFS über `geoservices.krzn.de/security-proxy`: am 15.12.2026 „Fehlende Berechtigung“, am 16.12.2026 frei abrufbar; sechs Gemeinden (auch Bedburg-Hau, Wachtendonk, beide leer); GeoJSON scheitert bei Kleve und Uedem an Bögen, GML geht. **Eingebaut 1.163.0** |
| Wesel: städtische Baugrundstücke | zum Verkauf stehende Grundstücke | dl-de/zero-2-0 | Datei unter `geoportal.wesel.de/opendata/Baugrundstuecke/` ergab 404, am 16.12.2026 erneut 404 (auch `.kml`, `.geojson`; Ordner gesperrt); der Katalog verweist weiter auf die alte Datei |
| Kloster Lehnin: Immobilienangebote | 6 Objekte mit Preis, Größe, Planungsrecht | dl-de/by-2-0 | WFS `geoportal-klosterlehnin.de/isk/lehn_immobilien`, Einträge von 2014 und 2016: veraltet |
| Baulückenkataster (§ 200 Abs. 3 BauGB): Krefeld, Köln (Baupotenziale), Elmshorn | sofort bebaubare Flurstücke, keine Angebote, keine Eigentümer | dl-de/zero-2-0 bzw. CC BY 4.0 | WFS, nicht im Einzelnen abgerufen |
| Krefeld: Wohnungsangebot (Wohnberechtigungsschein) | angebotene geförderte Wohnungen | dl-de/zero-2-0 laut GovData | Schnittstelle `krefeld.de/www/wohnraum.nsf/apijson.xsp/…` liefert eine Fehlerseite |

## Eingebaut (1.162.0, 15. Dezember 2026)

Auf Wunsch des Nutzers: `v1/angebote` mit Gelsenkirchen, Rhein-Kreis Neuss und Saarland, Kartenebene, Abschnitt in der Ortsauskunft, Verweise auf BImA und ZVG-Portal; Einzelheiten in `docs/ortsauskunft.md`. Kreis Kleve seit 1.163.0 (16. Dezember 2026) eingebaut. Ludwigslust-Parchim und Schwerin (Datenbankfehler des Dienstes, am 16. Dezember 2026 unverändert), Wesel (404, unverändert) und Kloster Lehnin (veraltet) bleiben offen; sie stehen in `docs/entdeckung/bauer.md` zur Nachprüfung.

## Folgerung

- Inserate von Portalen, Wohnungsunternehmen und Landesbetrieben: nur als Verweis, nie als Daten. Eine Genehmigung müsste der Nutzer selbst einholen (BImA, Justiz für das ZVG-Portal, BIM, BLB NRW, Immobilien Freistaat Bayern).
- Einbaubar wäre eine Ebene „Flächen- und Leerstandsbörsen“ aus den offenen Datensätzen oben (Gelsenkirchen, Rhein-Kreis Neuss, später Saarland, Ludwigslust-Parchim, Schwerin) über `v1/karte`, dazu am Punkt Verweise auf die Angebotsseiten von BImA und Land und das ZVG-Portal. Die Abdeckung bliebe auf wenige Kreise beschränkt; das muss die Seite sagen.
