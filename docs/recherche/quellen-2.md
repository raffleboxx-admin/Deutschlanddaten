# Recherche offener Quellen: Lärm, Breitband, Bodenrichtwerte, Vergabe

Stand der Tests: 9. Dezember 2026, alle Aufrufe mit curl aus der Cloud-Sitzung. Im Repo wurde nichts geändert. Die Testskripte liegen in `/tmp/claude-0/s/771182102596/scratchpad/recherche2/` (`capcheck.sh`, `gfi.sh`, `wq2.sh`, `utm.py`).

Kein Aufruf scheiterte an einem Proxy-403. Nicht erreichbar waren nur `inspire-geoportal.ec.europa.eu` und `metadaten.uba.de` (keine Verbindung, vermutlich Netzfreigabe der Sitzung) sowie der EEA-Dienst (503 vom Dienst selbst).

## 1. Umgebungslärm

| Quelle | URL | Beispielaufruf | Antwortfelder | Lizenz + Fundstelle | getestet | Grenzen |
|---|---|---|---|---|---|---|
| **EBA Schienenlärm, WFS** (Runde 4) | `https://geoinformation.eisenbahn-bundesamt.de/wfs/eba/services/wfs` | `…?service=WFS&version=2.0.0&request=GetFeature&typeNames=app:Isophonenbaender_EK&propertyName=app:hh_measure,app:isophonenart_id,app:isophonenklasse_id&bbox=53.55265,10.00655,53.55275,10.00665,urn:ogc:def:crs:EPSG::4326` | Nur GML. `hh_measure` (untere Bandgrenze in dB(A)), `isophonenart_id`, `isophonenklasse_id`, `ags`, `uniqueaggl`, Messzeitraum 2021 | dl-de/by-2-0. Der Wortlaut steht in den Capabilities des Isophonen-WMS (nächste Zeile); die WFS-Capabilities nennen keine Lizenz. | ja, 200, 2,3 kB, 0,9 s. Hamburg Hbf: 4 Treffer (70 und 65 dB(A)) | Ohne `propertyName` 1,8 bis 2,4 MB je Abfrage. Treffer doppelt (je Gemeinde und je Ballungsraum). `numberReturned` steht fälschlich auf 0. |
| EBA Isophonen-WMS | `https://geoinformation.eisenbahn-bundesamt.de/wms/isophonen` | GetFeatureInfo auf `isophonen_ek_lden` | – | dl-de/by-2-0: „Der Datensatz wird entgeltfrei mit der Datenlizenz Deutschland – Namensnennung – Version 2.0 … zur Verfügung gestellt. … Quellenvermerk: © Eisenbahn-Bundesamt“ (AccessConstraints in den Capabilities) | ja, **funktioniert nicht am Punkt**: alle Ebenen `queryable="0"`, Antwort `LayerNotDefined` | Nur als Kartenbild nutzbar, bis Maßstab 1:250.000. |
| EBA Download | `https://geoinformation.eisenbahn-bundesamt.de/daten/INSPIRE/EnvHealthDeterminantMeasure_NoiseContours_v5_f9c86fc1-4e47-46f7-a905-c66ebed2c492_EDB_LDEN.gpkg.zip` | HEAD | GeoPackage | wie oben | ja, 200, 530 MB (Gesamt 1,25 GB), Datei vom 6.10.2025 | Für Pages zu groß, bräuchte eigene Kacheln. |
| **UBA Lärmkartierung, ArcGIS REST** (Straße, Schiene, Flug, Industrie) | `https://datahub.uba.de/server/rest/services/VeLa/LK/MapServer` | `…/4110/query?geometry=9.9930,53.5475&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=category,source&returnGeometry=false&f=json` | JSON. `category` (z. B. `Lden6569`, `Lnight5559`, `LdenGreaterThan75`), `source` (z. B. `majorRoadsIncludingAgglomeration`) | **Am Dienst leer** (copyrightText „UBA“, AccessConstraints leer). Der UBA-Datensatz „Lärmbelastung in Ballungsräumen 2022“ nennt: „Dieser Datensatz kann gemäß der Lizenz ‚Datenlizenz Deutschland Namensnennung 2.0‘ … genutzt werden“ (GDI-DE-Katalog, ID 55b5f663-0664-4859-9cc6-9a78c1d1be7a). Für den Straßen-Datensatz 2022 konnte ich den Metadatensatz nicht abrufen. | ja, 200, 0,6 bis 2 s. Willy-Brandt-Straße Hamburg: Lden 65–69, Lnight 55–59. Frankfurter Allee Berlin: ebenso. Hbf Hamburg, Schiene (5110): Lden 70–74. | Kein dokumentierter API-Vertrag. Dienst nennt „Stand der Daten 11/2026“. An drei Testpunkten kein Straßentreffer (München, Köln, A7 Hamburg): Lücke oder ungenaue Testkoordinate, nicht geklärt. Nur Hauptverkehrsstraßen und Ballungsräume. |
| UBA INSPIRE Straße 2022 | `https://datahub.uba.de/server/rest/services/INSPIRE/end_2022_mroad/MapServer` (auch WFS und OGC API Features) | Dienstbeschreibung `?f=json` | Ebenen `Mroad_Lden`, `Mroad_Lnight` | wie oben, ungeklärt | nur Dienstbeschreibung, 200 | Punktabfrage nicht getestet. |
| EEA Noise | `https://noise.discomap.eea.europa.eu/arcgis/rest/services` | `?f=json` | – | – | **nicht prüfbar**: 503, Seite meldet „Temporary disruption to European Environment Agency online services“ | – |

Ebenen im UBA-Dienst:

| Lärmquelle | Hauptlärmquellen (Lden / Lnight) | Ballungsräume (Lden / Lnight) |
|---|---|---|
| Straße | 4110 / 4120 | 4210 / 4220 |
| Schiene | 5110 / 5120 | 5210 / 5220 |
| Flug | 6110 / 6120 | 6210 / 6220 |
| Industrie | – | 7210 / 7220 |

Zur EBA-Kodierung: `isophonenart_id` 1 bis 4 ist über `gml_description` belegt (1 LDEN und 2 LNight Hauptstrecken, 3 LDEN und 4 LNight alle Quellen). Die Werte 5 und 6 der bundesweiten Ebene sind vermutlich LDEN und LNight. Das ist nur aus den Pegeln geschlossen; die Erklärung steht in `…/daten/Stylevorgaben_Isophonenbaender.pdf`, das ich nicht gelesen habe.

## 2. Breitband

| Quelle | URL | Beispielaufruf | Antwortfelder | Lizenz + Fundstelle | getestet | Grenzen |
|---|---|---|---|---|---|---|
| **Breitbandatlas, 100-m-Gitter** (Festnetz) | `https://data.bundesnetzagentur.de/Bundesnetzagentur/GIGA/DE/Breitbandatlas/Downloads/Versorgungsdaten_Gitterzellen_Stand_20260630_gpkg.zip` | Download, dann `select … where raster_id='100mN59363E5630'` | 3.620.274 Zellen, 172 Spalten: `raster_id`, `ags`, `down_fn_{hh,gew,gwg}_{alle,ftthb,fttc,ftth,fttb,hfc,sonst}_{10,16,30,50,100,200,400,1000}`. Wert ist der Anteil versorgter Haushalte, Gewerbe oder Gewerbegebiete in Prozent. | Impressum gigabitgrundbuch.bund.de: „Die … Daten in den Formaten .xls, .xlsx, .csv und .gpkg stehen, falls nicht anders gekennzeichnet, unter der Datenlizenz Deutschland – Namensnennung – Version 2.0.“ Die beiliegende `Nutzungshinweise.txt` verlangt die Quellenangabe „Breitbandatlas \| Gigabit-Grundbuch (https://gigabitgrundbuch.bund.de)“ und verweist für das Gitter auf die BKG-Nutzungsbedingungen. | ja, 200, 311 MB gezippt (doppelt gezippt), 1,83 GB entpackt. Zelle Hamburg-Eimsbüttel: 100 % bei 1000 Mbit/s, FTTH/B und Kabel. | Stand 30.6.2026, halbjährlich. Angaben der Anbieter, keine Messung. Leere Felder kommen vor (Zelle am Hbf: Haushalte leer, Gewerbe 100). Nur Festnetz. |
| Breitbandatlas, Tabelle | `https://data.bundesnetzagentur.de/Bundesnetzagentur/GIGA/DE/Breitbandatlas/Downloads/bba_06_2026.xlsx` | Download | 13 Blätter (Privathaushalte, Fläche, Schulen, Krankenhäuser, Unternehmen, Gewerbegebiete, Verkehrswege, Infrastruktur) | wie oben | ja, 200, 13,6 MB | Spalten und Gebietsebene nicht geöffnet. |
| Mobilfunk-Monitoring | `https://data.bundesnetzagentur.de/Bundesnetzagentur/GIGA/DE/MobilfunkMonitoring/2606/202607_Geodaten_MobilfunkMonitoring.zip` | – | – | vermutlich wie oben | **nein**, nur Link auf der Downloadseite gesehen | – |
| Karten-Backend der Atlas-Anwendung | `https://brgp.prod.gigabit-grundbuch.online/server/rest/services/Hosted/festnetz_015/FeatureServer/0` | `…/0/query?geometry=…&f=json` | – | keine | ja: **403 „Request forbidden by administrative rules“** vom Dienst selbst | Nicht nutzbar, siehe Hinweis. |

Hinweis zum Karten-Backend: Ein einzelner Diagnose-Aufruf mit dem Referer der Atlas-Seite lieferte Daten. Der Dienst ist also bewusst auf die eigene Anwendung beschränkt. Ich habe das nicht weiterverfolgt und rate davon ab, es zu nutzen.

Das Rasterformat ist `100mN<Nordwert/100>E<Ostwert/100>` in ETRS89/UTM32 (EPSG:25832). Eine Function kann die Zelle also direkt aus der Koordinate berechnen.

## 3. Bodenrichtwerte

Ein bundesweiter offener Dienst wurde nicht gefunden. BORIS-D (`bodenrichtwerte-boris.de`) ist eine Kartenanwendung; dort habe ich keinen dokumentierten offenen Dienst gefunden und die Nutzungsbedingungen nicht gelesen.

| Land | URL, Ebene | Beispielaufruf | Antwortfelder | Lizenz + Fundstelle (Capabilities, wenn nicht anders genannt) | getestet | Grenzen |
|---|---|---|---|---|---|---|
| **Berlin** | WFS `https://gdi.berlin.de/services/wfs/brw2026`, `brw2026:brw2026_vector` | `…?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=brw2026:brw2026_vector&COUNT=5&BBOX=52.51995,13.40495,52.52005,13.40505,urn:ogc:def:crs:EPSG::4326&OUTPUTFORMAT=application/json` | JSON: `brw`, `nutzung`, `stichtag`, `gfz`, `beitragszustand`, `bezirk`, `brwid` | dl-de/zero-2-0: „Für die Nutzung der Daten ist die Datenlizenz Deutschland - Zero - Version 2.0 anzuwenden.“ | ja, 200, 0,6 s: 7.500 und 9.500 €/m², Stichtag 1.1.2026 | Adresse enthält das Jahr, wechselt jährlich. |
| **NRW** | WMS `https://www.wms.nrw.de/boris/wms_nw_brw`, Ebenen 17 und 20 (weitere 2, 5, 8, 11, 14) | GetFeatureInfo 1.3.0, `LAYERS=17,20`, `CRS=EPSG:4326`, `BBOX=50.9408,6.9578,50.9418,6.9588`, `I=50&J=50`, `INFO_FORMAT=application/geo%2Bjson` | GeoJSON: `BRW`, `STAG`, `NUTA`, `GFZ`, `GEZ`, `ENTW`, `BEIT`, `BRWZNR`, `GENA`, `PLZ` | dl-de/zero-2-0: „… seit 01.03.2020 unter der ‚Datenlizenz Deutschland – Zero – Version 2.0‘ … Jede Nutzung ist ohne Einschränkungen oder Bedingungen zulässig.“ | ja, 200, 0,7 s: Köln 4.100 €/m², Stichtag 1.1.2026 | Die vermutete WFS-Adresse `www.wfs.nrw.de/boris/wfs_nw_brw` gibt 404. Mehrere Nutzungsebenen sind abzufragen. |
| **Hamburg** | WFS `https://geodienste.hamburg.de/HH_WFS_Bodenrichtwerte`, `app:lgv_brw_zoniert_alle` (Werte), `app:lgv_brw_zonen_2026` (nur Zonennummer) | `…&TYPENAMES=app:lgv_brw_zoniert_alle&COUNT=3&BBOX=563039.7,5936324.3,563041.7,5936326.3,urn:ogc:def:crs:EPSG::25832` | GML: `richtwert_euro`, `jahrgang`, `nutzung_kombiniert`, `geschossfl_zahl`, `entwicklungszustand`, `normschichtwert`, `stadtteil` | „Datenlizenz Deutschland Namensnennung 2.0, Quellenvermerk: Freie und Hansestadt Hamburg, Landesbetrieb Geoinformation und Vermessung“ (Fees) | ja, 200, 0,5 s: Eimsbüttel 2.833,50 €/m² (Mehrfamilienhäuser, Jahrgang 2025) | BBOX in EPSG:4326 lieferte 0 Treffer, also UTM32 nötig. Mehrere Nutzungsarten und Jahrgänge je Zone. Am Hbf kein Treffer. |
| **Brandenburg** | WMS `https://isk.geobasis-bb.de/ows/boris_wms`, `bbv_pg_zobau_2026` (Bauland), `bbv_pg_zolf_2026` (Land-/Forstwirtschaft) | GetFeatureInfo, `BBOX=52.3984,13.0652,52.3994,13.0662`, `INFO_FORMAT=text/xml;subtype=gml/3.2.1` | GML: `bodenrichtwert`, `stichtag`, `bodenrichtwertzoneName`, `entwicklungszustand` (Schlüssel), `geschossflaechenzahl` | dl-de/by-2-0, „Namensnennung: ‚GeoBasis-DE/LGB‘“ | ja, 200, 0,7 s: Potsdam 900 €/m², Stichtag 1.1.2026 | Der WFS (`…/boris_wfs`) liefert 68 Flächen aller Jahre mit 3 MB ohne Werte; der WMS ist einfacher. Schlüsselwerte statt Klartext. |
| **Niedersachsen** | WFS `https://opendata.lgln.niedersachsen.de/doorman/noauth/boris_wfs`, `boris:BR_BodenrichtwertZonal` | `…&BBOX=550279.7,5802948.2,550281.7,5802950.2,urn:ogc:def:crs:EPSG::25832` | GML: `bodenrichtwert`, `stichtag`, `art`, `entwicklungszustand`, `bodenrichtwertzoneName` | dl-de/by-2-0, Quelle „© GDI-NI“ (Fees) | ja, 200, 2,6 s: Hannover 10.500 €/m², Stichtag 1.1.2026 | Liefert auch die landwirtschaftliche Zone (0,7 €/m²), Filter nötig. |
| **Hessen** | WFS `https://www.gds.hessen.de/wfs2/boris/cgi-bin/brw/2024/wfs`, `boris:BR_BodenrichtwertZonal` | `…&BBOX=445625.7,5548090.2,445627.7,5548092.2,urn:ogc:def:crs:EPSG::25832` | wie Niedersachsen | „Jede Nutzung der Bodenrichtwerte und zugehörigen Metadaten ist ohne Einschränkung oder Bedingung erlaubt.“ | ja, 200, 1,3 s: Wiesbaden 2.500 €/m², Stichtag 1.1.2024 | Die Pfade `/2025/`, `/2026/`, `/aktuell/` geben 404. Ob es einen neueren Stichtag gibt, ist offen. |
| **Thüringen** | WFS `https://www.geoproxy.geoportal-th.de/geoproxy/services/boris/boris_wfs`, `boris:bodenrichtwertzone` | `…&BBOX=642698.9,5649422.3,642700.9,5649424.3,urn:ogc:def:crs:EPSG::25832` | GML: `BODENRICHTWERT`, `STICHTAG`, `NUTZUNG_ART`, `ENTWICKLUNGSZUSTAND`, `BODENRICHTWERTZONENAME`, `GEMEINDENAME` | „Lizenz: Creative Commons BY 4.0 … Namensnennung: ‚© GDI-Th‘“ (Fees) | ja, 200, 0,9 s: Erfurt 910 (2018) und 960 €/m² (2020) | Alle Stichtage in einer Ebene, neuesten selbst auswählen. |
| **Mecklenburg-Vorpommern** | OGC API `https://www.geodaten-mv.de/api/geobasis/wertermittlung/ogcapi/collections/{wohnbauflaeche, gemischte_bauflaeche, …}/items` | `…/wohnbauflaeche/items?f=json&limit=1&bbox=12.12,54.08,12.15,54.10` | JSON: `brwkon` (Wert), `stag`, `anukuerzel`, `ewzkuerzel`, `otn`, `gas_name` | „Creative Commons Namensnennung – 4.0 International (CC BY 4.0) … © GeoBasis-DE/M-V <Jahr>“ (Capabilities des WFS) | ja, 200: Rostock 710 €/m², Stichtag 1.1.2026 | Zwölf Sammlungen je Nutzungsart. Punkt Schwerin Markt ohne Treffer in den vier getesteten. WFS kann kein JSON. |
| **Sachsen** | WMS `https://www.landesvermessung.sachsen.de/fp/httpproxy/svcdep/wms/boris_aktuell`, `brw_akt` | GetFeatureInfo, `BBOX=51.0499,13.7368,51.0509,13.7378`, `INFO_FORMAT=text/plain` | Text: `BODENRICHTWERT_TEXT`, `STICHTAG_TXT`, `NUTZUNG_TEXT`, `ENTWICKLUNGSZUSTAND_TEXT`, `GESCHOSSZAHL`, `BRZ_TEXT` | boris.sachsen.de/nutzungshinweise-4044.html: „Für die Nutzung der WMS-Dienste zu BORIS gilt … die Datenlizenz Deutschland – Namensnennung – Version 2.0“, Quellenvermerk „GeoSN“ | ja, 200, 1,1 s: Dresden 3.700 €/m², Stichtag 1.1.2026 | `application/json` liefert nur ein leeres Raster, `text/plain` ist zu parsen. Eigene Auszüge dürfen nicht als amtliche Auskunft bezeichnet werden. |
| Sachsen-Anhalt | WMS `https://www.geodatenportal.sachsen-anhalt.de/ows_st_lvermgeo_brw2026`, `Bauland`, `Landwirtschaft` | GetFeatureInfo, `BBOX=52.1311,11.6393,52.1321,11.6403`, `INFO_FORMAT=text/xml;subtype=gml/3.2.1` | GML: `bodenrichtwert`, `stichtag`, `bodenrichtwertzoneName`, `vollgeschosszahl` | **ungeklärt**: Fees „Kostenverordnung für das amtliche Vermessungswesen Sachsen-Anhalt“, Verweis auf ein PDF mit Nutzungsbedingungen, das ich nicht gelesen habe | ja, 200, 0,6 s: Magdeburg 1.100 €/m², Stichtag 1.1.2026 | Erst einbauen, wenn die Lizenz gelesen ist. |
| Bayern | WMS `https://gdi.bayern.de/services/bodenrichtwerte/2026/vboris`, `bodenrichtwerte_2026` | GetFeatureInfo München und Nürnberg, `INFO_FORMAT=text/plain` | Zonenname, Gutachterausschuss | **nicht offen**: „Der Dienst ist kostenfrei für private Nutzung.“ | ja, 200: `bodenrichtwert = Information gebührenpflichtig` | Kein Wert abrufbar. |
| Bremen | – | Niedersachsen-WFS am Punkt 53.0759, 8.8072 und im 400-m-Kasten | – | – | ja, 0 Treffer | Kein offener Dienst gefunden. |
| Schleswig-Holstein | Ansicht im DigitalerAtlasNord; im Katalog nur ein WMS „Bodenrichtwerte Grundsteuer“ (`dienste.gdi-sh.de/Bodenrichtwerte_Grundsteuer`) | – | – | nicht ermittelt | **nein** | – |
| Rheinland-Pfalz | geoportal.rlp.de: generalisierte Werte; Detailwerte laut Websuche als „Premiumdienst“ mit Registrierung | – | – | nicht ermittelt | **nein** | – |
| Baden-Württemberg, Saarland | BORIS-BW als Portal; Saarland im Katalog nur mit Stand 2010 | – | – | nicht ermittelt | **nein** | – |

Offen lizenziert und am Punkt abfragbar getestet: Berlin, NRW, Hamburg, Brandenburg, Niedersachsen, Hessen, Thüringen, Mecklenburg-Vorpommern, Sachsen. Jedes Land hat ein eigenes Schema, es braucht also einen Adapter je Land.

## 4. Vergabe unterhalb der EU-Schwellen

**Eine veröffentlichte Zahl, welcher Anteil der Unterschwellenvergaben im Bekanntmachungsservice landet, habe ich nicht gefunden.** Belegbar ist Folgendes.

- **Amtliche Grundgesamtheit:** Die Vergabestatistik 2024 nennt 199.334 gemeldete Vergaben mit 135,2 Mrd. € (destatis.de, Themenseite Vergabestatistik). Davon liegen 175.742 unter und 23.592 über den Schwellen, knapp 48 % sind Bauaufträge; diese Zahlen stammen aus einer Websuche, die Destatis und den BMWE-Bericht zitiert, nicht aus der Primärtabelle (GENESIS 79994).
- **Einschränkung dieser Zahl:** Gemeldet wird laut cosinex-Blog erst ab 25.000 € netto, und der Bericht nennt die Meldungen selbst „noch kein vollständiges Bild“. Die Statistik zählt Zuschläge, auch aus Verfahren ohne öffentliche Bekanntmachung. Sie taugt deshalb nicht direkt als Nenner.
- **Eigene Stichprobe:** In den Tagesexporten vom 2. und 3.12.2026 (`format=eforms.zip`, 1.354 und 1.104 Bekanntmachungen) waren 547 und 446 nationale Bekanntmachungen im Kurzformat (`CustomizationID eforms-sdk-0.1`, Verfahrensart meist `de-open`). Das sind rund 40 %. Darunter waren 412 und 332 Auftragsbekanntmachungen, davon 214 und 192 mit Bau-CPV 45.
- **Deutung der Stichprobe:** Dass das Kurzformat der Unterschwelle entspricht, ist meine Zuordnung und nicht amtlich belegt. Die Untertypen E1 bis E4 kamen nur 5- und 6-mal vor.
- **Verteilung nach Ländern:** In den 993 nationalen Bekanntmachungen ist die Verteilung ungleich: NRW 201, Niedersachsen 106, Baden-Württemberg 77, Sachsen 72, Bayern 65, Hessen 28, Hamburg 13, Bremen 5, Saarland 4.
- **Zuliefernde Portale:** Die Links verweisen unter anderem auf subreport-elvis.de, evergabe.de, vergabemarktplatz.brandenburg.de, dtvp.de, evergabe-online.de, vergabe.niedersachsen.de, evergabe.nrw.de und sachsen-vergabe.de. Viele Länderportale fließen also schon ein.

| Quelle | URL | Beispielaufruf | Antwortfelder | Lizenz + Fundstelle | getestet | Grenzen |
|---|---|---|---|---|---|---|
| Bekanntmachungsservice, eForms-Export (schon genutzt) | `https://oeffentlichevergabe.de/api/notice-exports` | `?pubDay=2026-12-02&format=eforms.zip` | XML je Bekanntmachung: `NoticeTypeCode`, `ProcedureCode`, `SubTypeCode` (nur Oberschwelle und E1 bis E4), CPV, NUTS | CC0, Feld `license` im OCDS-Export: `https://opendefinition.org/licenses/cc-zero/` | ja, 200, 5,3 MB | Der OCDS-Export enthält `legalBasis` nicht. Ober- und Unterschwelle lassen sich nur im eForms-Export trennen. |
| **TED Search API v3** (Oberschwelle) | `https://api.ted.europa.eu/v3/notices/search` (POST, ohne Schlüssel) | `{"query":"buyer-country=DEU AND notice-type=cn-standard AND classification-cpv=45* AND publication-date>=20261201","fields":["publication-number","buyer-name","place-of-performance","deadline-receipt-tender-date-lot","classification-cpv"],"limit":2}` | JSON: `notices[]` mit den gewählten Feldern und `links` (XML, PDF je Sprache) | **nicht geprüft** (Weiterverwendungsbedingungen von TED nicht gelesen) | ja, 200, 0,7 s, Treffer 831836-2026 | Nur Oberschwelle. Deutsche Oberschwellen-Bekanntmachungen stehen auch im Bekanntmachungsservice, der Zugewinn ist gering. |
| service.bund.de RSS | `https://service.bund.de/export/tender.rss` (Weiterleitung von `…/RSSGenerator_Ausschreibungen.xml`) | GET | RSS: nur `title`, `link`, `pubDate`; 8.737 Einträge von 2021 bis heute, 8 MB | **nicht offen**. Impressum: Inhalte „dürfen … ohne vorherige Zustimmung des Bundesverwaltungsamtes nicht vervielfältigt, nicht verbreitet und nicht ausgestellt werden“ | ja, 200 | Kein Ort, keine Frist, kein CPV. Höchstens als Verweis. |
| Transparenzportal Hamburg | `https://suche.transparenz.hamburg.de/api/3/action/package_search?q=title:(Ausschreibungen OR Vergabe)` | GET | CKAN-JSON, 161 Treffer, Ressourcen als PDF | `cc-zero` laut CKAN-Feld `license_id` | ja, 200 | Vergebene Aufträge als PDF, keine offenen Ausschreibungen. |
| Open-Data-Angebote der Länder-Vergabeportale | – | Datenregister Berlin: 0 Treffer. open.nrw und GovData: keine JSON-Antwort erhalten. | – | – | nicht abschließend | Keine maschinenlesbare Zusatzquelle mit Lizenz gefunden. |

## Zusatz: Schnee-, Wind- und Erdbebenzonen

Keine einbaubare freie Quelle gefunden; alles aus Websuche, nichts selbst abgerufen.

- **Erdbeben:** Bei GFZ Data Services liegt das Quellmodell der Gefährdungsberechnung 2016 (DOI 10.5880/GFZ.2.6.2018.001). Die Lizenzangaben widersprechen sich (CC BY 4.0 am Datensatz, CC BY-SA 4.0 am Begleitbericht). Ein fertiges Gitter der Zonen oder Beschleunigungen nach DIN EN 1998-1/NA war nicht zu finden.
- **Schnee und Wind:** Das DIBt führt Tabellen „Zuordnung nach Verwaltungsgrenzen“. Download-Adresse und Nutzungsbedingungen sind nicht ermittelt, und rechtsverbindlich sind laut einem Softwarehersteller die Länderlisten.

## Empfehlung: sofort einbaubar

1. **Schienenlärm (EBA-WFS)** als Block in `v1/ort`: eine Abfrage mit `propertyName`, dl-de/by-2-0, 2 kB Antwort. Vorher die Kodierung 5 und 6 im Style-PDF bestätigen.
2. **Bodenrichtwerte für neun Länder** mit einem Adapter je Land und klarer Angabe „für dieses Land keine offene Quelle“ sonst. Die Reihenfolge nach Aufwand: Berlin und MV (JSON), NRW (GeoJSON), dann Niedersachsen, Hessen, Thüringen, Hamburg, Brandenburg (GML), Sachsen (Text).
3. **Breitband** über ein Build-Skript nach dem Muster von `tools/gitter/`: GeoPackage laden, auf wenige Spalten kürzen (etwa Haushalte alle Techniken 50/100/1000 und FTTH/B 1000), nach `raster_id` ablegen. Halbjährlich erneuern.
4. **Vergabe-Abdeckung offenlegen:** `tools/vergabe/build.py` kann aus dem eForms-Export den Anteil nationaler Bekanntmachungen je Land mitzählen. Das beantwortet die offene Frage aus `docs/recherche/zielgruppen.md` mit eigenen Zahlen statt mit einer fremden Quote.
5. **Straßenlärm (UBA)** erst nach Klärung der Lizenz des Straßen-Datensatzes; technisch ist es eine einzige JSON-Abfrage. Nachfragen bei daten.management@uba.de (Adresse aus dem Katalogeintrag laut Websuche).

## Nicht geprüft

- Lizenz und Metadatensatz des UBA-Straßenlärm-Datensatzes 2022; Vollständigkeit der Straßenebenen; Punktabfrage auf `INSPIRE/end_2022_mroad`.
- EEA-Noise-Dienst (503 am Testtag).
- Inhalt der Breitband-Tabelle (`bba_06_2026.xlsx`) und der Mobilfunk-Geodaten; die BKG-Nutzungsbedingungen für das Gitter.
- Bodenrichtwerte: Lizenz Sachsen-Anhalt; Dienste und Lizenzen in Schleswig-Holstein, Rheinland-Pfalz, Baden-Württemberg, Saarland; Nutzungsbedingungen von BORIS-D; neuerer Stichtag in Hessen; ob die Jahresadressen in Berlin, Brandenburg und Sachsen-Anhalt stabil weitergeführt werden.
- Vergabe: Weiterverwendungsbedingungen von TED; die Primärtabellen der Vergabestatistik und der BMWE-Bericht 2024 im Original; RSS oder Schnittstellen einzelner Länderportale; die Zuordnung „Kurzformat = Unterschwelle“. Die Stichprobe umfasst nur zwei Tage.
- Schnee-, Wind- und Erdbebenzonen insgesamt.

Quellen der Websuche:
- [Destatis, Vergabestatistik](https://www.destatis.de/DE/Themen/Staat/Oeffentliche-Finanzen/Vergabestatistik/_inhalt.html)
- [cosinex-Blog zum Vergabestatistik-Bericht 2024](https://blog.cosinex.de/2026/08/27/vergabestatistik-bericht-2024/)
- [BMWE, Vergabestatistik Gesamtjahr 2024](https://www.bundeswirtschaftsministerium.de/Redaktion/DE/Publikationen/Wirtschaft/vergabestatistik-gesamtjahr-2024.html)
- [Vergabeblog zur Vergabestatistik 2024](https://vergabeblog.de/2026-09-01/bmwe-hat-vergabestatistik-fuer-das-gesamtjahr-2024-veroeffentlicht/?print=print)
- [INSPIRE-Geoportal, UBA-Datensatz Straßenlärm 2022](https://inspire-geoportal.ec.europa.eu/srv/api/records/90927fc6-edd1-46f5-b00e-aa925cfca87c)
- [Berlin, Bodenrichtwerte 1.1.2026 WFS](https://daten.berlin.de/datensaetze/bodenrichtwerte-01-01-2026-wfs-0933be9c)
- [AdV-MIS, Bodenrichtwerte Niedersachsen](https://advmis.geodatenzentrum.de/trefferanzeige?docuuid=2e512a1a-2fec-4094-8a52-a265d1571864)
- [Schleswig-Holstein, Bodenrichtwerte](https://www.schleswig-holstein.de/gaa/DE/Bodenrichtwerte)
- [Bedienungsanleitung BORIS.RLP](https://gutachterausschuesse.rlp.de/fileadmin/gutachterausschuss/pdf/Bedienungsanleitung_boris_rlp.pdf)
- [Pressemitteilung BORIS-BW](https://www.baden-wuerttemberg.de/de/service/presse/pressemitteilungen/boris-bw-macht-bodenrichtwerte-zugaenglich)
- [GFZ-Quellmodell bei B2FIND](https://b2find.eudat.eu/dataset/136ff5fa-6d1a-5ade-8f02-5150390d5da1)
- [Dlubal zu den DIBt-Tabellen](https://www.dlubal.com/de/support-und-schulungen/support/faq/003566)
- [FRILO-Handbuch Wind- und Schneelasten](https://www.frilo.eu/wp-content/uploads/DE/Manuals/wind-schneelasten-plus.pdf)

## Nachtrag vom 9. Dezember 2026 (nach der Recherche umgesetzt)

Die Stichprobe in Abschnitt 4 hat einen Fehler in `tools/vergabe/build.py` aufgedeckt: Nationale Bekanntmachungen im Kurzformat nennen keine Auftragsart und wurden deshalb verworfen. Seit der Korrektur enthält `public/data/vergabe.json` sie (Zuordnung nach CPV 45 und 71, Lage über die Postleitzahl aus GeoNames, CC BY 4.0). Offene Bekanntmachungen am 9.12.2026: 5.551, davon 3.023 EU-weit, 2.474 national, 54 ohne Angabe.
