# Welche Daten es noch gibt und was man damit machen könnte (Recherche 16. Dezember 2026)

Wunsch des Nutzers: „Recherchiere welche Daten es noch gibt und was man damit machen könnte“. Ausgangspunkt war der Bestand in `luecken-2026-12.md`; Wetter, Gefahren, Verkehr, Statistik, Energie und die Länderdienste sind dort schon recherchiert und größtenteils eingebaut. Hier stehen nur Bereiche, die das Projekt noch nicht hatte. „geprüft“ heißt: Datei oder Dienst am 16. Dezember 2026 abgerufen und die Bedingung selbst gelesen.

## Nutzbar

| Quelle | Inhalt | Bedingung (geprüft) | Was man damit machen kann | Aufwand |
|---|---|---|---|---|
| **Deutschlandatlas** des Bundes (Fahrzeiten **eingebaut 1.166.0**: `v1/fahrzeiten`; die Kreiswerte noch nicht), Downloads Stand 2026 (`deutschlandatlas.bund.de/fileadmin/Downloaddateien/HA26/`: CSV je Gemeinde `GEM1225`, `GEM1224`, `GEM1222`, Verbandsgemeinden `VBGEM1224`, Kreise `KRS1224`, Beschreibung in `Deutschlandatlas-Daten_HA26.xlsx`) | **Je Gemeinde Pkw-Fahrzeit** zur nächsten Hausarztpraxis, Apotheke, Notaufnahme, zum Supermarkt, zur Grundschule, Schule der Sekundarstufe I und II, zum Hallen- und Freibad, zu Normal- und Schnellladesäulen, Polizei, Luftrettung; dazu Beschäftigtenquote, Gigabit-, LTE- und 5G-Versorgung, Bevölkerungsdichte und -entwicklung, Steuereinnahmekraft. **Je Kreis** rund 50 Werte, darunter Mieten, Baulandpreise, Wohnfläche, Heizung, Pflege, Kinderbetreuung, Grundsicherung, Straftaten und Wohnungseinbrüche | „Vervielfältigung und Verbreitung, auch auszugsweise, mit Quellenangabe gestattet“ (Text in der Beschreibungsdatei). Dieselbe Klasse wie Bundeswahlleiterin und Krankenhausverzeichnis, die schon genutzt werden | „Wie weit ist es von hier zum Hausarzt, zur Notaufnahme, zur Schule?“ als amtliche Fahrzeit je Gemeinde, neben der Luftlinie aus OpenStreetMap; Vergleich mit Kreis und Deutschland; Antwortzeile für „Arzt“, „Notaufnahme“, „Schule“ auf dem Land; neue Kreisebenen (Einbrüche, Straftaten je Einwohner) | klein: eine CSV je Ebene, Gemeindeschlüssel wie `v1/gemeinde` |
| **abgeordnetenwatch.de API** (**eingebaut 1.167.0** für den Bundestag: `v1/abgeordnete`; Landtage offen) (`www.abgeordnetenwatch.de/api/v2/…`) | Parlamente, Wahlperioden, Wahlkreise, Kandidaten und Abgeordnete von Bundestag, Landtagen und EU-Parlament, Abstimmungen und das Stimmverhalten je Abgeordnetem, Fragen und Antworten | **CC0 1.0** laut Feld `meta.abgeordnetenwatch_api.licence` jeder Antwort (geprüft). Die Seite „Werte und Haltung“ nennt ODbL; beides ist nach den Projektregeln zulässig | „Wer vertritt mich?“: Wahlkreis an der Adresse (Bundestag und Landtag), die direkt gewählten und die Listen-Abgeordneten des Wahlkreises, ihr Stimmverhalten bei den letzten Abstimmungen. Öffentliche Ämter, keine Aussage über Bewohner | mittel: Wahlkreisflächen der Bundeswahlleiterin (in `v1/wahl` schon genutzt) und der Länder, Zuordnung über die Wahlkreisnummer |
| **Fahrraddiebstahl in Berlin** (**eingebaut 1.172.0**: `v1/fahrraddiebstahl`) (Polizei Berlin, `www.polizei-berlin.eu/Fahrraddiebstahl/Fahrraddiebstahl.csv`, rund 4,5 MB) | jede angezeigte Tat mit Datum, Uhrzeit, Planungsraum (LOR), Schadenshöhe, Fahrradart, Delikt; täglich neu | **CC BY** ohne Versionsangabe (Datenregister Berlin, geprüft); nach den Projektregeln zulässig, als „CC BY (ohne Versionsangabe)“ ausweisen | „Wie oft werden hier Fahrräder gestohlen?“: Taten im Planungsraum der letzten zwölf Monate, Vergleich mit Berlin, Tageszeiten; zusammen mit den Radunfällen ein Rad-Abschnitt | klein: CSV plus Planungsräume (LOR, Berlin, dl-de/zero) |
| **Digitale Orthophotos NRW** (**eingebaut 1.170.0** mit 13 weiteren Ländern und der Zeitreise NRW: `v1/luftbild`) (WMS `www.wms.nrw.de/geobasis/wms_nw_dop`, 10 cm; dazu historische Orthophotos) | Luftbild an der Adresse, auch frühere Jahrgänge | „gebührenfrei nach Open-Data-Prinzipien“, dl-de/zero-2-0 (Capabilities, geprüft). Rheinland-Pfalz DOP20 dl-de/by-2-0 laut Katalog. **Bundesweit (BKG `wms_dop`) nicht**: Abruf 403, nur für Behörden | Luftbild als Kartenebene über `v1/wms`; „Zeitreise“ am Grundstück in NRW: Was stand hier früher? Nützlich bei Altlasten, Baugrund, Bebauungsplan | klein je Land: Eintrag in `DIENSTE` von `lib/wmskarte.js` |
| **Sentinel-2-Mosaik des BKG** (**eingebaut 1.170.0**) (WMS `sgx.geodatenzentrum.de/wms_sen2europe`) | Satellitenbild Europa, 10 m | „geldleistungsfrei“ nach den Bedingungen für Copernicus-Sentinel-Daten (Capabilities, geprüft) | grobes Satellitenbild für alle Länder ohne offene Orthophotos | klein |

## Gefunden, aber nicht nutzbar oder nicht geklärt

| Quelle | Ergebnis |
|---|---|
| Kriminalitätsatlas Berlin (143 Bezirksregionen, 17 Deliktarten, Tabelle `fallzahlen_hz-2016-2025.xlsx`) | Lizenz **CC BY-SA ohne Versionsangabe** (Datenregister Berlin, geprüft). Nach den Projektregeln nicht freigegeben. **Entscheidung des Nutzers nötig.** Der größte Nutzen für Bürger unter den Funden, weil die Seite Kriminalität bisher nur je Kreis zeigt |
| Grundsteuer 2025 (aufkommensneutrale Hebesätze nach der Reform) | Nur als PDF-Listen einzelner Länder (NRW, Schleswig-Holstein, Sachsen), ohne Lizenz; das Register Baden-Württemberg ist seit 30. Juni 2025 offline. Die Regionalstatistik (Tabelle 71231, die `v1/gemeinde` nutzt) liefert als jüngstes Jahr 2023, also vor der Reform. **Lücke: Die Seite zeigt Hebesätze von 2023**; das muss an der Zahl stehen (steht dort schon mit Jahr) |
| Zuständigkeitsfinder (Portalverbund Online-Gateway, PVOG): „Welches Amt ist für mich zuständig?“ | Schnittstelle nur mit API-Schlüssel nach Antrag; nach den Projektregeln (keine Anmeldung) nicht zulässig |
| Jobbörse der Bundesagentur für Arbeit | keine Lizenz; der Zugang läuft über einen undokumentierten Schlüssel. Nicht nutzbar |
| Gigabit-Grundbuch: geplanter und geförderter Glasfaserausbau | Ausbauplanung nur für Berechtigte; der öffentliche WMS zeigt Fördergebiete nur je Kreis und Land |
| Einzelne Baugenehmigungen mit Adresse | in keinem Portal gefunden; offen sind nur Zählungen (München, Leipzig, Düsseldorf je Wohnquartier) |
| Bevölkerungsprognose 2045 des BBSR (Kreise) | nur als Dashboard; Download und Lizenz nicht gefunden |
| Thünen-Landatlas (Erreichbarkeitsmodell, Raster) | Seite am 16.12.2026 in Wartung; ein vergleichbarer Thünen-Datensatz steht unter CC BY 4.0. Nachprüfen; der Deutschlandatlas deckt die Fragen je Gemeinde ab |
| Hauskoordinaten und Hausumringe (BKG, Stand 2025) | Lizenz beim BKG nicht bestätigt (für Behörden); einzelne Länder geben ihre Teile unter dl-de/by-2-0 ab. Für die Seite ohne neuen Nutzen, solange die Adresssuche funktioniert |

## Was man daraus machen könnte (Vorschläge, nach Nutzen für Bürger)

1. **Versorgung auf dem Land:** Pkw-Fahrzeiten aus dem Deutschlandatlas als Zeile „Bis zum Hausarzt … Minuten, bis zur Notaufnahme …“, mit Vergleich zum Kreis und zu Deutschland. Dazu Antwortzeilen für „Arzt“, „Notaufnahme“, „Schule“. Das beantwortet eine Frage, die Google nur als Route zu einem einzelnen Ziel beantwortet, nicht als amtliche Grundversorgung.
2. **Wer vertritt mich?** Wahlkreis und Abgeordnete (Bund und Land) an der Adresse, mit den letzten Abstimmungen. Neu für die Seite, nützlich vor Wahlen, ohne Bewertung von Personen.
3. **Kriminalität näher am Ort:** Einbrüche und Straftaten je Kreis aus dem Deutschlandatlas sofort; in Berlin Fahrraddiebstähle je Planungsraum; den Kriminalitätsatlas nur, wenn der Nutzer CC BY-SA freigibt.
4. **Luftbild und Zeitreise:** Orthophotos der Länder mit offener Lizenz als Kartenebene. In NRW frühere Jahrgänge am Grundstück, etwa für Altlasten oder als Vergleich vor einem Kauf.
5. **„Was wird hier gebaut?“** aus vorhandenen Daten: Bebauungspläne im Verfahren, Ausschreibungen, Baustellen und Baugenehmigungszahlen zu einem Abschnitt bündeln. Neue Quellen sind dafür nicht nötig.
6. **Grundsteuer 2025:** offen dokumentieren, dass die amtlichen Hebesätze nach der Reform noch nicht als offene Daten vorliegen. Die Länderlisten (PDF) als Verweis, nicht als Zahl.

## Quellen der Recherche

- Deutschlandatlas, Downloads: https://deutschlandatlas.bund.de/service/daten-herunterladen/aktuelle-downloaddaten/aktuelle-downloaddateien
- abgeordnetenwatch API: https://www.abgeordnetenwatch.de/api
- Datenregister Berlin (Kriminalitätsatlas, Fahrraddiebstahl): https://datenregister.berlin.de
- WMS NRW DOP: https://www.wms.nrw.de/geobasis/wms_nw_dop
- Transparenzregister Grundsteuer: https://www.finanzverwaltung.nrw.de/aufkommensneutrale-hebesaetze, https://www.baden-wuerttemberg.de/de/service/presse/pressemitteilung/pid/transparenzregister-fuer-grundsteuer-geht-offline
- PVOG: https://produktportal.pvog.fitko.de/api/suchdienst/
- Jobsuche: https://github.com/bundesAPI/jobsuche-api
- Gigabit-Grundbuch WMS: https://gigabitgrundbuch.bund.de/GIGA/DE/Breitbandatlas/Dokumente/WMS.pdf
- BKG Hausumringe: https://sg.geodatenzentrum.de/public/gdz/dokumentation/deu/hu-de.pdf
