# Freie Daten, die noch nicht angebunden sind (Recherche 13. Dezember 2026)

Fünf Recherchen je Bereich, danach je Ländergruppe eine gezielte Nachsuche für die Lücken der Länderdienste. „geprüft“ heißt: Dienst abgerufen und Lizenz in Metadaten oder Katalog gesehen. Nur offene Lizenzen (CC BY 4.0, CC0, dl-de/by-2-0, dl-de/zero-2-0, GeoNutzV, ODbL) zählen als nutzbar.

## Umwelt, Wetter, Gefahren

| Quelle | Zugang | Lizenz | Nutzen an der Adresse | Aufwand | geprüft |
|---|---|---|---|---|---|
| ODL-Messnetz (BfS, Gamma-Ortsdosisleistung) | WFS `imis.bfs.de/ogc/opendata/ows`, `opendata:odlinfo_odl_1h_latest`, GeoJSON | GeoNutzV / dl-de/by-2-0 (sitepolicy) | nächste Messstelle µSv/h, stündlich | klein | eingebaut (im Code geprüft am 14.12.2026: `functions/api/v1/standort.js`) |
| DWD Pollenflug (eingebunden 13.12.2026, `live/gesundheit`) | `opendata.dwd.de/climate_environment/health/alerts/s31fg.json`, WMS `dwd:Pollenflug` | CC BY 4.0 | Belastung je Region, 3 Tage | klein | ja |
| DWD UV-Index (eingebunden 13.12.2026, `live/gesundheit`) | `…/health/alerts/uvi.json`, GRIB unter `…/health/forecasts/` | CC BY 4.0 | nächste Stadt / Raster | klein | ja |
| DWD Hitzewarntrend (eingebunden 14.12.2026 als Block `hitze` in `live/gesundheit`; Warnkreis am Punkt über WFS `dwd:Warngebiete_Kreise`, Kennung CCC passt zu allen 402 Schlüsseln der Datei) | `…/health/forecasts/heat/hwtrend_JJJJMMTT.json` | CC BY 4.0 | 8 Tage je Warnkreis | klein | ja |
| DWD Biowetter, gefühlte Temperatur | `…/health/alerts/biowetter.json`, `gt.json` | CC BY 4.0 | Hinweis je Region | klein | Biowetter eingebaut 14.12.2026 (`live/gesundheit`, Block `biowetter`, über WFS `dwd:Biowettervorhersage` mit Punktfilter); gefühlte Temperatur (thermischer Gefahrenindex `gt.json`) geschlossen 14.12.2026: nur je Stadtname ohne Lage; Wärmebelastung am Punkt kommt über die Hitzewarnung (Block `hitze`) |
| DWD Waldbrand- und Graslandfeuerindex | `…/CDC/derived_germany/fire_danger_index/` | CC BY 4.0 | Stufe an nächster Station (Saison) | mittel | eingebaut 14.12.2026: `live/waldbrand`, `jetzt.waldbrand` in `v1/ort` |
| DWD Warnungen je Gemeinde | WFS `maps.dwd.de/geoserver/dwd/ows`, `dwd:Warnungen_Gemeinden` | CC BY 4.0 | feiner als Kreiswarnungen | klein | eingebaut 14.12.2026 (`live/warnungen?lat=&lon=`, WFS `dwd:Warnungen_Gemeinden` mit `INTERSECTS(THE_GEOM,POINT(lat lon))`; `v1/ort` nutzt es) |
| DWD Frosteindringtiefe, Bodenfeuchte (eingebunden 14.12.2026 als Stationswert der berechneten Bodendaten `derived_germany/soil/daily/recent/` in `v1/klima`; das 1-km-Raster erscheint nur monatlich) | `…/CDC/grids_germany/daily/frost_depth/`, `soil_moist/` | CC BY 4.0 | Frosttiefe für den Bau | mittel | ja |
| DWD Klimakennwerte 1 km (Hitze-, Frost-, Eistage, Dürreindex; eingebunden 14.12.2026 in `v1/klima` ohne Dürreindex) | `…/CDC/grids_germany/multi_annual/` | CC BY 4.0 | Klimaprofil der Adresse | mittel | ja |
| DWD Globalstrahlung 1 km (Mittel 1991–2020 eingebunden 14.12.2026 in `v1/klima`) | `…/CDC/grids_germany/annual/radiation_global/` | CC BY 4.0 | grober PV-Ertrag überall | mittel | ja |
| Erdbeben GFZ GEOFON | FDSN `geofon.gfz.de/fdsnws/event/1/query` | CC BY 4.0 | Beben im Umkreis | klein | eingebaut 14.12.2026 (`v1/georisiko`, Block `erdbeben`) |
| PRTR (UBA) | `thru.de/downloads/` CSV-Export | Nutzungsbedingungen thru.de (Quelle nennen, nicht verändern; nicht CC BY, geprüft 14.12.2026) | Industriebetriebe mit Emissionen im Umkreis | mittel | eingebaut 14.12.2026 (`v1/emissionen`) |
| Badegewässer (EEA) | discodata.eea.europa.eu, WISE_BWD | CC BY 4.0 | nächste Badestelle mit Klasse | klein | Lizenz ja; zurückgestellt: am 14.12.2026 dreimal geprüft (zuletzt gegen 16 Uhr), am 15.12.2026 gegen 16 Uhr erneut: beide 503; Discodata 503 und SDI-Webdav mit Störungsseite der EEA („Temporary disruption“); Datei `eea_t_bathing-water-status_p_1990-2025_v01_r00` bei Wiederkehr nehmen |
| WRRL-Gewässerzustand (Länder; bundesweit nur über WasserBLIcK mit Registrierung, deshalb nicht nutzbar; Nachsuche 14.12.2026) | z. B. Sachsen LfULG WFS | dl-de/by bzw. CC BY | Zustand des nächsten Gewässers | mittel–groß | Lizenz ja |

Nicht nutzbar: NINA/MoWaS (keine Lizenz gefunden), UFZ-Dürremonitor (nur wissenschaftlich/redaktionell; Ersatz DWD-Bodenfeuchte), sensor.community (DbCL/ODbL unklar, unkalibriert), UBA-Lärm (keine Lizenz), BGR-Erdbebendienst (404).

## Verkehr und Mobilität

| Quelle | Zugang | Lizenz | Nutzen | Aufwand | geprüft |
|---|---|---|---|---|---|
| Lkw-Parken an Autobahnen (DATEX II, statisch) | Mobilithek `mdp-api/files/aux/110000000002465001/…` (2.612 Plätze) | GeoNutzV | nächster Lkw-Parkplatz | klein | eingebaut 13.12.2026 (`v1/anfahrt`, Block `lkw_parken`) |
| Hamburg OGC-API: Gefahrgutstraßen, Tempo-Zonen, Verkehrsstärken (Kfz/Rad), Verkehrsmeldungen Polizei, Verkehrslage, Parkhäuser, StadtRAD, Fluglärmschutzbereich | `api.hamburg.de/datasets/v1/…` | dl-de/by-2-0 | viele Hamburger Ortsangaben, Fluglärm = Bauauflage | klein je Satz | Fluglärmschutzbereich eingebaut 14.12.2026 (`v1/laerm`, Block `flug`); Höchstgeschwindigkeiten mit Tempo-Zonen, Parkhäuser, Verkehrsstärken Kfz und Rad eingebaut 14.12.2026 (`v1/hamburg`); StadtRAD und Gefahrgutstraßen ohne Lizenzangabe im Datensatz, nicht übernommen; Verkehrsmeldungen Polizei (`verkehrsinformation`) und Verkehrslage (`verkehrslage`, INRIX/TraffGo, dl-de/by-2-0) doch gefunden und am 14.12.2026 in `live/verkehrsmeldungen` eingebaut |
| Verkehrsmeldungen BW (TIC3) und Bedarfsumleitungen BW | MobiData BW | dl-de/by bzw. dl-de/zero | Sperrungen im Umkreis | mittel | Verkehrsmeldungen eingebaut 14.12.2026 (`live/verkehrsmeldungen`, DATEX II `incidents_lmsbw.datex2.xml`, dl-de/by-2-0); Bedarfsumleitungen: im Katalog von MobiData BW nicht gefunden |
| Lärmschutzbereich BER | `inspire.brandenburg.de/services/am_fluglaermschutz_wfs` | dl-de/by-2-0 (geprüft 14.12.2026) | Bauauflage | klein | eingebaut 14.12.2026 (`v1/laerm`, Block `flug`, mit Münster/Osnabrück) |
| ParkAPI MobiData BW | `api.mobidata-bw.de/park-api/…` | je Quelle (nur offene filtern) | Parken | mittel | eingebaut 14.12.2026 (`v1/parken`): 21 von 71 Quellen mit offener Lizenz (CC BY 4.0, CC0, dl-de/by-2-0), die übrigen werden nur gezählt |
| GBFS Sharing (MobiData BW 106 Systeme, nextbike CC0) | `api.mobidata-bw.de/sharing/gbfs`, `gbfs.nextbike.net` | dl-de/by bzw. CC0 | Leihrad/Carsharing | mittel | nextbike eingebaut 14.12.2026 (`v1/sharing`, 45 Systeme, CC0-1.0 je `system_information`). MobiData BW geprüft: von 106 Systemen nennen 87 keine Lizenz im Feed, Bird und Lime eigene Nutzungsbedingungen, nur Car-ship dl-de/by-2-0 und Velo Fluo ODbL; deshalb nicht übernommen |
| Radzählstellen (München, Hamburg, BW) | Stadtportale | dl-de/by | Radverkehr | mittel | BW und München eingebaut 14.12.2026 (`v1/radzaehlung`, Eco-Counter über MobiData BW, 179 Zählstellen; Raddauerzählstellen München, 5 Zählstellen; beide dl-de/by-2-0); Hamburg: Teil der Hamburger OGC-Zeile |
| ÖPNV-Güteklassen BW (eingebunden 14.12.2026 als Block `gueteklasse` in `v1/haltestellen`) | MobiData BW | dl-de/by | Anbindungsgüte | klein | ja |
| Tankerkönig | `creativecommons.tankerkoenig.de` | CC BY 4.0 | Spritpreise | klein, Schlüssel nötig | geschlossen 14.12.2026: Abruf nur mit persönlichem API-Schlüssel nach Anmeldung; Quellen mit Anmeldung sind nach den Projektregeln nicht zulässig |
| DB StaDa/FaSta (Aufzüge) | API-Marketplace | CC BY 4.0 | Aufzug defekt? | mittel, Schlüssel | geschlossen 14.12.2026: nur über den DB API Marketplace mit Anmeldung und Schlüssel; nicht zulässig |
| GTFS-Realtime (gtfs.de) | `realtime.gtfs.de/realtime-free.pb` | unklar | Verspätungen | groß | geschlossen 14.12.2026: erreichbar, aber ohne genannte Lizenz; nach den Projektregeln nicht nutzbar |

Nicht nutzbar: Autobahn-API (keine Lizenz; GeoNutzV nur am App-Eintrag – bei der Autobahn GmbH nachfragen), ParkenDD (meist ohne Lizenz), Stellplatzregelungen FID move (CC BY-NC), Mobilithek-Einträge „RESTRICTED_USE“ (Bayern-Baustellen, Leipzig, Hessen-Umleitungen, Berlin-Verkehrslage).

## Statistik, Wohnen, Soziales

| Quelle | Zugang | Lizenz | Nutzen | Aufwand | geprüft |
|---|---|---|---|---|---|
| Weitere Zensus-2022-Gitter (Heizungsart, Energieträger, Baujahr, Gebäudetyp, Wohnfläche, Haushaltsgröße, Eigentumsform …) | destatis.de/static/DE/zensus/gitterdaten/ | dl-de/by-2-0 | „Energie am Haus“ im 100-m-Gitter | klein (wie `build100.py`) | eingebaut 13.12.2026 (`v1/gebaeude`: Heizungsart, Energieträger, Baujahr, Gebäudetyp; Eigentum, Miete, Leerstand schon im Gitter) |
| Immobilienrichtwerte NRW | opengeodata.nrw.de …/boris/IRW/ | dl-de/zero-2-0 | €/m² Wohnfläche für Haus/Wohnung | mittel | eingebaut (im Code geprüft am 14.12.2026: `lib/immobilienrichtwert.js`) |
| Grundstücksmarktdaten NRW | …/boris/GMD/GMDNRW_CSV.zip | dl-de/zero-2-0 | Preise je Gemeinde | klein | eingebaut 14.12.2026 (`v1/immobilienrichtwert`, Block `marktdaten_gemeinde`) |
| Wohnlagen Mietspiegel Berlin | WFS `gdi.berlin.de/services/wfs/wohnlagenadr2026` | dl-de/zero-2-0 | Wohnlage an der Adresse | klein | eingebaut (im Code geprüft am 14.12.2026: `lib/wohnlage.js`) |
| Bundestagswahl 2025 (Wahlbezirke, Kreise; eingebunden 14.12.2026 als `v1/wahl`) | bundeswahlleiterin.de Open Data | Verbreitung mit Quellenangabe gestattet | Ergebnis je Gemeinde/Kreis | klein–mittel | ja |
| Krankenhausverzeichnis 2024 (Destatis; eingebunden 14.12.2026 mit Stand 31.12.2025 als `v1/krankenhaus`) | destatis.de xlsx | mit Quellenangabe gestattet | Notfallstufe, Betten | mittel (Geokodierung) | ja |
| Regionalstatistik: Pkw nach Kraftstoff/E-Autos, Tourismus, Pflegeplätze, Kinderbetreuung, Schulen, Wohngeld, Flächennutzung | `regionalstatistik.de/genesisws/downloader/…` | dl-de/by-2-0 | neue Kreisebenen | klein | erledigt ohne neuen Abruf (geprüft 14.12.2026): Pkw nach Antrieb mit E-Anteil, Übernachtungen und Gäste, Pflege, Kinderbetreuung, Wohngeld und Flächennutzung stehen schon als INKAR-Kennzahlen in `v1/kennzahlen` (Kreise und Gemeinden), Schulen in `v1/schulen` |
| Schulverzeichnis Berlin | WFS `gdi.berlin.de/services/wfs/schulen` | dl-de/zero-2-0 | amtliche Schulen | klein | eingebaut (im Code geprüft am 14.12.2026: `tools/schulen/amtlich.py`) |

Seit 13. Dezember 2026 eingebunden: INKAR (`v1/kennzahlen`; die Nutzungshinweise des BBSR nennen dl-de/by-2-0, der Download-Server hat keinen TLS-Fehler) und aus den weiteren Zensus-Gittern Heizungsart, Energieträger, Baujahr und Gebäudetyp (`v1/gebaeude`). Nicht nutzbar oder offen: BA-Statistik (eigene Bedingungen, keine stabilen Dateien), Handels-/Unternehmensregister (Personennamen), Immobilienrichtwerte Niedersachsen (Lizenz widersprüchlich), Einzel-Insolvenzbekanntmachungen (nicht zur Weiterverwendung freigegeben).

## Energie und 3D-Stadt

| Quelle | Zugang | Lizenz | Nutzen | Aufwand | geprüft |
|---|---|---|---|---|---|
| Solarpotenzialanalyse HH (Dachseiten, Gebäude) | `api.hamburg.de/datasets/v1/solarpotenzialanalyse` | dl-de/by-2-0 | „Lohnt PV auf meinem Dach?“ | klein | eingebaut 14.12.2026 (`v1/solar`, Gebäudewerte; die Ertragsfelder je Dachseite sind nicht beschrieben und bleiben weg) |
| Wärmekataster und Wärmepumpenpotenzial HH | `…/waermekataster_waermebedarf`, `…/waermepumpenpotenzial` | dl-de/by-2-0 | Wärmebedarf, WP-Eignung | klein | eingebaut 14.12.2026 (`v1/waerme`, Blöcke `waermebedarf` und `waermepumpe`) |
| Solarkataster NRW (Dach, Freifläche, Strahlung) | opengeodata.nrw.de …/solarkataster/ | dl-de/zero-2-0 | PV je Dach in NRW | mittel–groß | eingebaut 14.12.2026 (`v1/solar` über den WMS Energieatlas NRW, Layer `sk_potentiale_photovoltaik_dachflaechen`; der Download wäre rund 4 GB). Derselbe WMS hat Wärmekataster (Raumwärmebedarf Baublock, Wärmenetze, Szenarien 2045) und Zensus-Heizungsarten: in `v1/waerme` eingebaut (1.117.0: Wärmebedarf Baublock und Wärmenetze) |
| Wärmestudie NRW, Gründachkataster NRW, Windpotenzialflächen NRW | opengeodata.nrw.de, wms.nrw.de | dl-de/zero-2-0 | Wärme, Wind | klein–groß | Wärmestudie (Baublock, Szenario 2045) über den WMS Energieatlas eingebaut 14.12.2026; Windenergiebereiche der Regionalplanung eingebaut 14.12.2026 (`v1/regionalplan`, `tools/regionalplan_nw/build.py`, dl-de/zero-2-0 laut Open.NRW); Gründachkataster geschlossen: nur als Geodatabase je Regierungsbezirk (rund 1,9 GB), kein Abfragedienst gefunden, Nutzen an der Adresse gering gegenüber dem Aufwand |
| Geothermie NRW (IS GT) | WMS `wms.nrw.de/gd/wms_nw_inspire-gt50` | dl-de/by-2-0 | Erdwärme in `v1/waerme` | klein | eingebaut (im Code geprüft am 14.12.2026: `lib/waerme.js`) |
| Berlin Umweltatlas: Gebäudeeignung Wärme, Fernwärme, Gas, Solaranlagen, Gründächer | WFS `gdi.berlin.de/services/wfs/…` | dl-de/zero-2-0 | Wärme, Solar | klein | Gebäudeeignung Wärme eingebaut 14.12.2026 (`v1/waerme`, Block `gebaeude_waerme`, dl-de/zero-2-0 laut Capabilities); für Solaranlagen, Gründächer, Fernwärme und Gas fand sich unter den naheliegenden WFS-Namen kein Dienst |
| Wärmeatlas Saarland, Wärmebedarf SH (100 m) | geoportal.saarland.de, service.gdi-sh.de | CC BY 4.0 | Wärmebedarf | klein | SH eingebaut 14.12.2026 (`v1/waerme`, Block `waermebedarf_gitter`; Lizenz CC BY 4.0 laut license.txt im Paket); Saarland: kein Dienst und kein Download gefunden, nur Viewer und Bericht |
| Freiflächen-PV-Kulisse und Wind-Vorranggebiete Bayern | LfU-WMS, RISBY-WFS | CC BY 4.0 | Windpotenzial (Regionalplanung) | klein | Regionalplan eingebaut 14.12.2026 (`v1/regionalplan`: WMS `risby.bayern.de/RisGate/servlet/Regionalplanung`, zwölf Festlegungen, CC BY 4.0 laut Metadaten Geoportal Bayern); die Freiflächen-PV-Kulisse des LfU geschlossen 14.12.2026: im GDI-Server des LfU kein abfragbarer Dienst gefunden (nur der Kartenviewer des Energie-Atlas), die Kulisse ist eine Kriterienliste mit Ausschluss- und Restriktionsflächen, regionale Planungshilfen liegen nur als PDF vor |
| LoD2 weiterer Länder | NRW, BY, NI, HE, ST, BB, RP, SL, HB, SN | dl-de bzw. CC BY 4.0 | 3D außerhalb Hamburgs | groß | zurückgestellt 14.12.2026: Lizenzen offen, aber je Land Kachelung, Umrechnung und Speicher im Umfang des Hamburger Stadtmodells; eigenes Vorhaben, Bibliotheken in `3d-darstellung.md` |
| Baumkataster Berlin, Köln, Leipzig | WFS der Städte | dl-de/zero bzw. dl-de/by | Bäume wie Hamburg | klein | eingebaut 13.12.2026 (Straßenbäume Berlin, Köln, Leipzig) |
| Hamburg Stadtmöblierung (WC mit Trinkbrunnen, Spielplätze, Grün) | OGC-API | dl-de/by bzw. dl-de/zero | Nahumfeld | klein | WC und Spielplätze eingebaut 14.12.2026 (`v1/hamburg`); Grün steht über OSM in `v1/umfeld` |

Nicht nutzbar: Hausumringe/Hauskoordinaten des BKG (nur an Behörden), Wasserstoff-Kernnetz (nur Bild), LGRB-BW nur für einzelne kostenpflichtige Reihen (ISONG, BSK, Bergbauberechtigungen; die Kartenwerke selbst stehen laut Metadaten unter dl-de/by-2-0, siehe Nachsuche), Solar-Kataster Hessen (Lizenz ohne Text), Baumdaten Bonn/Düsseldorf (closed), Netzbetreiber je Ort (nichts Offenes).

## Nachsuche 14. Dezember 2026: Regionalplan, Wasserschutz, Straßenlärm, Baustellen

| Thema | Land | Dienst | Lizenz | Folge |
|---|---|---|---|---|
| Windenergiegebiete (Regional- und Bauleitplanung) | alle | UBA `gis.uba.de/daten2/KoopA_Veroeffentlichung_2026.zip` | CC0 (GDI-DE) | eingebaut 14.12.2026 (`v1/regionalplan`, Block `windgebiete`) |
| Festlegungen der Regionalpläne | BW, HE (Süd), RP, SN, SL, TH, BB (Havelland-Fläming), NI (Kreise) | WMS bzw. OGC-API, Einzelheiten in `docs/bau.md` | dl-de/by-2-0 bzw. CC BY 4.0 | BW, SN, SL eingebaut 14.12.2026 (`v1/regionalplan` 1.137.0); HE (Süd, Mittel, Nord) eingebaut 22.12.2026 (1.190.0); RP, BB nur Windflächen (durch UBA gedeckt); TH eingebaut 14.12.2026 aus dem Download (1.138.0) |
| Wasserschutz- und Überschwemmungsgebiete | bundesweit | BfG-Downloads (WasserBLIcK) | CC BY 4.0 (Download-Feed), GeoNutzV (WMS) | eingebaut am 14.12.2026 (1.135.0) für HB, BW, MV, ST in `v1/wasserrecht` (`tools/wasserschutz_bfg/build.py`) |
| Wasserschutz- und Überschwemmungsgebiete | HB | `gis-hub.bremen.de`, `geodienste.bremen.de` | „CC BY“ ohne Version | zur Entscheidung wie Bremen oben |
| Wasserschutz- und Überschwemmungsgebiete | MV | `umweltkarten.lung-mv.de/dienste/wg_schutzgebiete` | Capabilities CC BY-SA, Portal CC BY 4.0 | widersprüchlich, nicht eingebaut |
| Wasserschutzgebiete, Straßenlärm 2022 | BW | LUBW | eigene Nutzungsvereinbarung (Quellenvermerk) | zur Entscheidung |
| Straßenlärm 2022 | HB | Download `gdi2.geo.bremen.de/…/Laermkartierung_Strasse_2022_HB.zip` | „CC BY“ ohne Version | zur Entscheidung |
| Straßenlärm 2022 | MV, ST | – | – | nichts Abfragbares gefunden |
| Baustellen | Köln, Frankfurt am Main | Verkehrskalender, WFS mainziel.de | dl-de/zero-2-0, dl-de/by-2-0 | eingebaut 14.12.2026 (`live/baustellen`) |
| Baustellen | NRW, NI, TH, HB (Land) | Mobilithek | Freigabe durch Anbieter nötig | nicht nutzbar |

## Länderdienste: neue Funde für bestehende Lücken (erste Suche)

| Thema | Land | Dienst | Lizenz | geprüft | Folge |
|---|---|---|---|---|---|
| Bodenrichtwerte | RP | WMS `geo5.service24.rlp.de/wms/RLP_VBORISFREE2026.fcgi`, Ebene `RLP_1`, nur `text/html` | dl-de/by-2-0 | ja (Mainz 3.070 €/m²) | eingebaut (im Code geprüft am 14.12.2026: `lib/bodenrichtwert.js`) |
| Bodenrichtwerte | ST | `geodatenportal.sachsen-anhalt.de/ows_st_lvermgeo_brw2026` | dl-de/by-2-0 (Nutzungsbedingungen LVermGeo) | Lizenz | eingebaut (im Code geprüft am 14.12.2026: `lib/bodenrichtwert.js`) |
| Denkmäler | SL | WFS `geoportal.saarland.de/arcgis/services/Internet/Denkmalschutz/MapServer/WFSServer` | CC BY 4.0 | ja | eingebaut (im Code geprüft am 14.12.2026: `lib/denkmal.js`) |
| Denkmalzonen | RP | WMS über geoportal.rlp.de owsproxy (Dienst 3102) | dl-de/by-2-0 | ja | eingebaut (im Code geprüft am 14.12.2026: `lib/denkmal.js`) |
| Wasserschutz-/Überschwemmungsgebiete | SL | WMS `…/Internet/Wasser_Internet/MapServer/WMSServer` | CC BY 4.0 | ja | eingebaut (im Code geprüft am 14.12.2026: `lib/wasserrecht.js`) |
| Wasserschutzgebiete | RP | WMS `geodienste-wasser.rlp-umwelt.de/maps/wsg/wms` | CC BY 4.0 (Dienst 4561; älterer Eintrag CC BY 3.0) | ja | eingebaut (im Code geprüft am 14.12.2026: `lib/wasserrecht.js`) |
| Bebauungspläne | HE (Wetteraukreis, Hochtaunus, Groß-Gerau, Limburg-Weilburg, Hünfeld …) | INSPIRE-Umsetzer-WMS `BP_Plan` | dl-de/by-2-0 (Hünfeld CC0) | ja | eingebaut 13.12.2026 (`lib/bebauungsplan.js`, Kreise Hochtaunus, Groß-Gerau, Wetterau, Limburg-Weilburg u. a.) |
| Bergbau | SL | WMS `…/Internet/Bergbau_Internet/MapServer/WmsServer` | CC BY 4.0 | ja | eingebaut (im Code geprüft am 14.12.2026: `lib/georisiko.js`) |
| Straßenlärm | RP | WMS `map-umgebungslaerm.rlp-umwelt.de` | dl-de/by-2-0 | nur Runde 2017 | geschlossen 14.12.2026: nur die Lärmkartierung 2017, veraltet |

Weiter nicht nutzbar: Bodenrichtwerte BW (kommerziell ausgeschlossen; nachgeprüft am 13. Dezember 2026: der WMS des LGL verlangt eine Anmeldung, der ArcGIS-Dienst von gis.nrw.de antwortet mit 403, der Bodenrichtwert-WMS der Stadt Freiburg erlaubt laut Nutzungsbedingungen nur Ansehen und Einbinden ohne Weiterverarbeitung; auch als „nur nicht kommerziell“ deshalb nicht zulässig), SL (Stand 2018 ohne Lizenz), SH (nur Grundsteuerwerte); Denkmal BY (CC BY-ND); Wasserschutz MV (CC BY-SA), BW (Nutzungsvereinbarung); Bebauungspläne SL, Nordhessen (keine Lizenz); Flurstücke BY (kostenpflichtig); Altlasten Herne (Wartung).

## Länderdienste: gezielte Nachsuche je Land

Drei Nachsuchen (Nord: SH, HH, HB, NI, MV; Ost: BE, BB, SN, ST, TH; Süd/West: BW, BY, HE, RP, SL, NW) in GDI-DE-Katalog, Landesgeoportalen, GovData, Open.NRW, opengeodata.nrw und ArcGIS-Verzeichnissen der Länder. „Punkt ja“ heißt: Abfrage am Ort selbst gemacht und Antwort gesehen.

### Nutzbar

| Thema | Land | Dienst | Lizenz | Punkt | Folge |
|---|---|---|---|---|---|
| Georisiko (Rutschung, Steinschlag, Setzung, Verkarstung) | BW | WMS `services.lgrb-bw.de/ms/lgrb_geola_ing` (`geola_ing_*`, `geola_geo_karst`) | dl-de/by-2-0, „Datenquelle: Regierungspräsidium Freiburg - LGRB“ | ja (Stuttgart: kompressible Lockergesteine, Sulfatverkarstung) | eingebaut (im Code geprüft am 14.12.2026: `lib/georisiko.js`) |
| Bohrungen (Geologiedatengesetz) | RP | WFS `mapserver.lgb-rlp.de/cgi-bin/mc_geoldg`, `ms:Nachweisdaten` | dl-de/by-2-0 | ja (Mainz: Zweck, Endteufe, Verfahren) | eingebaut (im Code geprüft am 14.12.2026: `lib/bohrungen.js`) |
| Straßenlärm 2022 | SL | Datei (ZIP, Lärmpegel MRoad L_Den) bzw. OGC-API `geoportal.saarland.de/spatial-objects/398` | CC BY 4.0 | ja (Saarbrücken 55–59 dB(A)) | eingebaut 13.12.2026 über den WFS mit `PROPERTYNAME` (3–5 s, siehe unten) |
| Straßenlärm 2022 | BY | WMS `lfu.bayern.de/gdi/wms/laerm/hauptverkehrsstrassen`, `…/ballungsraeume` | CC BY 4.0 | ja (München 64,8 dB(A)), am 13.12. stabil | eingebaut am 13.12. in `v1/laerm` |
| Bodenkarte BK50, Hydrogeologie HK50 | BW | WMS `services.lgrb-bw.de/ms/lgrb_geola_bod`, `…/lgrb_geola_hyd` | dl-de/by-2-0 | ja | eingebaut (im Code geprüft am 14.12.2026: `lib/boden.js`) |
| Archäologische Kulturdenkmale | BW | WFS `owsproxy.lgl-bw.de/owsproxy/wfs/WFS_LAD_Archaeologische_Kulturdenkmale_BW` | dl-de/by-2-0 | ja (Heidelberg 30 Treffer) | eingebaut (im Code geprüft am 14.12.2026: `lib/denkmal.js`) |
| Bodenübersichtskarte BÜK100, Versickerung, Staunässe | SL | WMS `geoportal.saarland.de/arcgis/services/Internet/Boden_Internet/MapServer/WMSServer` | CC BY 4.0 | ja | eingebaut (im Code geprüft am 14.12.2026: `lib/boden.js`) |
| Grundwasser-Flurabstand an Bohrpunkten | RP | WMS `mapserver.lgb-rlp.de/cgi-bin/mc_wlf`, `gwfa` (`GWRUHE2`) | dl-de/by-2-0 | ja (Mainz 4) | geschlossen: Einheit nicht belegt, kein Messdatum; stattdessen Modell `mc_gwo` in `v1/grundwasser` |
| Erdwärme-Ampel | SL | WMS `…/Internet/Geothermie/MapServer/WMSServer` | CC BY 4.0 | ja | eingebaut (im Code geprüft am 14.12.2026: `lib/waerme.js`) |
| Hydrogeologie dHK100 (artesisch, Deckschichten) | BY | WMS `lfu.bayern.de/gdi/wms/geologie/hk100` | CC BY 4.0 | ja (Ingolstadt) | geschlossen: nennt keinen Flurabstand |
| Bebauungspläne Landkreis Amberg-Sulzbach | BY | WFS `gis.amberg-sulzbach.de/geoserver/geltungsbereiche/ows` (783 Pläne) | CC BY 4.0 | Abruf ja | eingebaut (im Code geprüft am 14.12.2026: `lib/bebauungsplan.js`) |
| Wasserschutz- und Überschwemmungsgebiete | TH | `geoproxy.geoportal-th.de/geoproxy/services/WSG_HQSG` (`wsg_hqsg`), `…/UESG` (`uesg`) | CC BY 4.0 | ja | eingebaut (im Code geprüft am 14.12.2026: `lib/wasserrecht.js`) |
| Bebauungspläne (XPlanung) | ST | `xplan2.geodatenportal.sachsen-anhalt.de/xplansyn-wfs/services/xplansynwfs` | dl-de/zero-2-0 (Metadaten) | ja (Halle) | nicht eingebaut: Metadaten verlangen für andere Websites die Zustimmung der Kommune (siehe unten) |
| Bodenkarte BGK100 | TH | `geoproxy.geoportal-th.de/geoproxy/services/bodengeologie` (`bgk100`) | CC BY 4.0 | ja | eingebaut (im Code geprüft am 14.12.2026: `lib/boden.js`) |
| Bodendaten LAGB (MMK) | ST | ArcGIS `LAGB_Bodendaten_B1_OpenData/MapServer`, Ebene 331 | CC BY 4.0 | ja | eingebaut (im Code geprüft am 14.12.2026: `lib/boden.js`) |
| Ingenieurgeologische Karte | BE | WMS `gdi.berlin.de/services/wms/ua_ingenieurgeologkarte_2017` | dl-de/zero-2-0 | ja | abgeschlossen 14.12.2026: der WMS enthält nur Bohrpunkte und Blattschnitte, keine Flächen am Punkt |
| Bodenübersichtskarte BÜK300, Konzeptbodenkarte (WCS `kbk_wcs`) | BB | `inspire.brandenburg.de/services/bokarten_wms` (`grundk_buek300`) | dl-de/by-2-0 | ja | eingebaut (im Code geprüft am 14.12.2026: `lib/boden.js`) |
| Ingenieurgeologische Karte IGK50 (Baugrund) | NI | `nibis.lbeg.de/net3/public/ogc.ashx?NodeId=193`, Ebene L152 | CC BY 4.0 | ja | eingebaut 14.12.2026 (`v1/boden`, Niedersachsen: Baugrundklasse, Bodengruppe DIN 18196, Tragfähigkeit und Hinweis der IGK50 am Punkt) |
| Grundwasseroberfläche HK50 | NI | wie oben, Ebene L159 | CC BY 4.0 | ja | geschlossen: Höhe in m NN, kein Flurabstand |
| Bodenkarte BK50 | SH | `umweltgeodienste.schleswig-holstein.de/WMS_BodenkundlicheKarten` (`BK50_Karte`) | CC BY 4.0 | ja | eingebaut (im Code geprüft am 14.12.2026: `lib/boden.js`) |
| Archäologische Denkmale | SH | JSON mit WKT-Flächen (Open-Data-Portal) | CC0 | Datei | eingebaut 14.12.2026 (`v1/denkmal`, `tools/denkmal_sh/archaeologie.py`, 3.668 Flächen, Stand 21.08.2026) |
| Bodenrichtwerte 2026 | HH | GML-Datei im Transparenzportal, OGC-API `uek_normierte_bodenrichtwerte` | dl-de/by-2-0 | ja | eingebaut 14.12.2026 (`v1/bodenrichtwert`, Hamburg aus `OHNE` entfernt; Lizenz dl-de/by-2-0 laut Transparenzportal, normierte Spanne je Baublock) |
| Baudenkmale, Straßenlärm 2022 | Rostock | WFS der Stadt | CC0 | ja | eingebaut (im Code geprüft am 14.12.2026: `lib/denkmal.js`) |
| Geologische Karte 1:5.000, Bodenformen | HH | Dienste der Urban Data Platform | dl-de/by-2-0 | ja | eingebaut 14.12.2026 (`v1/boden`, Hamburg über die OGC-API: Bodenformengesellschaft, Geologische Karte 1:5.000, Versickerungspotential) |

| Erlaubnisfähigkeit von Erdwärmesonden (EWA) | RP | WMS `mapserver.lgb-rlp.de/cgi-bin/mc_ewa_pruef`, Ebene `EWA-Karte` | dl-de/by-2-0 | ja (Mainz, Koblenz, Kaiserslautern; 36 Stichproben: Stufen A01 bis A04) | eingebaut 14.12.2026 (`v1/waerme`, 1.147.0); Ebenen Kollektoren und Grundwasser-Wärmepumpen ohne Felder am Punkt |
| Thermische Bodeneigenschaften (Erdwärmekollektoren, BÜK300) | BB | WFS `inspire.brandenburg.de/services/bogeothermie_wfs` | dl-de/by-2-0 | ja (Potsdam, Cottbus, Prignitz) | eingebaut 14.12.2026 (`v1/waerme`, 1.147.0) |
| Oberflächennahe Geothermie | HB | WMS `geodienste.bremen.de/wms_oberflaechennahe_geothermie` | „CC BY“ ohne Version | – | zur Entscheidung wie Bremen unten |
| Erdwärmeauskunft | MV | WMS/WFS `umweltkarten.mv-regierung.de/script/mv_a7_geothermie_erdwaerme_*` | „CC BY-SA“ ohne Version | – | zur Entscheidung (Version fehlt) |
| Geothermiepotential Rostock | Rostock | INSPIRE-WFS `geo.sv.rostock.de/inspire/er-v-geothermalenergypotential` | CC0 | GetFeature antwortet 400 | nicht eingebaut |
| ISONG (oberflächennahe Geothermie) | BW | WMS `services.lgrb-bw.de/ms/lgrb_isong` | ohne Lizenzangabe im Katalog; Auskunft laut LGRB kostenpflichtig | – | nicht eingebaut |

### Zur Entscheidung

- Denkmäler Sachsen: `cardomap3.idu.de/lfds/public/ogc.ashx?PKGID=5` (L1–L3, mit Name, Datierung, Flurstück; geprüft an der Frauenkirche) unter **CC BY 3.0 DE**. Verlangt wie CC BY 4.0 nur Namensnennung, steht aber nicht auf der Liste der zugelassenen Lizenzen.
- Denkmalatlas Niedersachsen: Metadaten CC BY 4.0, Schnittstelle CC BY-SA – widersprüchlich, erst klären.
- Bremen: „CC-BY“ ohne Versionsangabe.
- Baustellen Duisburg (ArcGIS `MP_Verkehrsportal/MapServer/2`, 56 Baustellen am 14.12.2026): CC BY 3.0 DE laut Open.NRW; wie Sachsen eine ältere CC-BY-Fassung.
- Bebauungspläne Landkreis Regensburg: GovData CC0, GDI-DE CC BY-ND.

### Gesucht, nichts Offenes gefunden

- Altlasten: in allen Ländern (Herne `geodaten.herne.de/geoserver/altlasten` CC0/dl-de/zero, aber weiter in Wartung; Bochum ohne Datei).
- Grundwasserflurabstand: HE, SL, BW, NW (NW nur als eigene Rechnung aus Grundwassergleichen und DGM möglich), ST (nur mit Anmeldung); BB als 273-MB-Datei (dl-de/by-2-0).
- Bodenrichtwerte: BY, SL (Einbindung untersagt), SH, HB.
- Bebauungspläne: SL (Rechte bei den Gemeinden), SN (ohne Lizenz); Nürnberg trotz CC BY 4.0 „Service not found“.
- Georisiken und Bohrungen HE: nur private Nutzung bzw. ohne Lizenz.
- Wasserschutzgebiete NW (Gewinnzweck nur mit Genehmigung; offen nur geplante Gebiete), BW (LUBW-Nutzungsvereinbarung).
- Denkmäler ST (NC-ND; seit 13.12.2026 als „nur nicht kommerziell“ eingebunden), MV: kein Landesdienst; die CC BY-SA 3.0 gilt für die Umweltdienste des LUNG, nicht für Denkmäler. Kreisdienst gefunden: WFS `geoportal.kreis-lup.de/deegree/services/baudenkmale` (Ludwigslust-Parchim, INSPIRE `ps:ProtectedSite`, EPSG:25833), Capabilities ohne Lizenz; laut Suchergebnis nennt der Katalogeintrag dl-de/by-2-0, GDI-DE- und INSPIRE-Katalog waren am 14.12.2026 nicht erreichbar (503/502). Nachgeprüft am 14.12.2026: Der genannte Datensatz 8207c47c-8b4a-4e12-aa5f-2a5da9b89740 betrifft die Denkmäler und Sehenswürdigkeiten Schwerins (22 Punkte ohne Namen); die Datensätze der Baudenkmale Ludwigslust-Parchim (dff27d4a…, bc10566f…, afe2a047… im GDI-DE-Katalog) nennen dl-de/by-2-0, Quellenvermerk „Landkreis Ludwigslust-Parchim“. Der WFS liefert rund 4.400 Lagepunkte, aber Name und Bezeichnung sind leer; der WMS `baudenkmale_wms` antwortet auf GetMap mit „not available“. Seit 1.142.0 in `v1/denkmal` als Kreis 13076: Lagepunkte bis 30 m um den Ort, ohne Name. Keine Kartenebene, solange der WMS keine Bilder liefert.
- Überschwemmungsgebiete ST (eigene Bedingungen); Bohrungen BW, SL (nur Landesnetz).
- Straßenlärm 2022: RP (im Katalog nur 2012 und 2017), SH (geprüft 14.12.2026: im Open-Data-Portal kein Lärmdatensatz, kein Dienst für 2022 gefunden).

## Stand der Einbindung, 13. Dezember 2026 (Versionen 1.77.0 bis 1.83.0)

Auf den Auftrag „alles einbauen, was als Problem eingestuft war“ hin eingebunden:

- `v1/wasserrecht`: Thüringen, Saarland, Rheinland-Pfalz (Wasserschutzgebiete).
- `v1/denkmal`: Baden-Württemberg, Saarland, Bremen, Niedersachsen (CC BY-SA 4.0), Schleswig-Holstein (Landesliste als Datei, ohne Lübeck), Rostock; Sachsen-Anhalt als „nur nicht kommerziell“ (CC BY-NC-ND 3.0 DE).
- `v1/georisiko`: Baden-Württemberg (Ingenieurgeologische Gefahrenhinweiskarte), Saarland (Bergbauberechtigungen); `v1/bohrungen`: Rheinland-Pfalz.
- `v1/boden`: Baden-Württemberg, Saarland, Thüringen, Schleswig-Holstein, Sachsen-Anhalt, Brandenburg.
- `v1/grundwasser`: Rheinland-Pfalz (Modell `mc_gwo`, statt der Bohrpunkte `gwfa`), Niedersachsen (Grundwasserstufe der BK50, Ebene L838).
- `v1/laerm`: Straßenlärm Saarland über den WFS (mit `PROPERTYNAME` drei bis fünf Sekunden, nicht wie oben vermerkt 15–25 s).
- `v1/waerme`: Erdwärme-Ampel Saarland.
- `v1/bebauungsplan`: Kreise Limburg-Weilburg, Rheingau-Taunus, Hochtaunus, Groß-Gerau, Amberg-Sulzbach; Hersfeld-Rotenburg, Schwalm-Eder, Werra-Meißner als „nur nicht kommerziell“.

Weiter draußen, mit Grund:

- Bebauungspläne Sachsen-Anhalt (XPlanung): Die Metadaten nennen dl-de/zero, verlangen im selben Eintrag aber für die Verwendung auf anderen Websites die Zustimmung der jeweiligen Kommune; das ist mehr als „nicht kommerziell“.
- Georisiken Hessen: „nur private Nutzung“ ist enger als „nicht kommerziell“.
- Denkmäler Sachsen (keine Lizenz), Bayern (CC BY-ND), Mecklenburg-Vorpommern (CC BY-SA 3.0, nicht geprüft eingebunden).
- Straßenlärm Bayern: Hauptverkehrsstraßen antworten am selben Punkt abwechselnd mit Pegel und NoData; die Ballungsraum-Ebenen wären nach mehrtägiger Prüfung möglich.
- Grundwasser: HK100 Bayern, HK50 Baden-Württemberg und HK50 Niedersachsen (L159) nennen keinen Flurabstand; Bohrpunkte RP `gwfa` ohne Messdatum.
- Bodenkarte Bremen, Mecklenburg-Vorpommern: kein Landesdienst gefunden. Hamburg und NI IGK50 (L152) seit 14.12.2026 in `v1/boden`. Ingenieurgeologische Karte Berlin: der WMS enthält nur Bohrpunkte und Blattschnitte, keine Flächen am Punkt; abgeschlossen.
