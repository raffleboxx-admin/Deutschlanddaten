# Freie Daten, die noch nicht angebunden sind (Recherche 13. Dezember 2026)

Fünf Recherchen je Bereich, danach je Ländergruppe eine gezielte Nachsuche für die Lücken der Länderdienste. „geprüft“ heißt: Dienst abgerufen und Lizenz in Metadaten oder Katalog gesehen. Nur offene Lizenzen (CC BY 4.0, CC0, dl-de/by-2-0, dl-de/zero-2-0, GeoNutzV, ODbL) zählen als nutzbar.

## Umwelt, Wetter, Gefahren

| Quelle | Zugang | Lizenz | Nutzen an der Adresse | Aufwand | geprüft |
|---|---|---|---|---|---|
| ODL-Messnetz (BfS, Gamma-Ortsdosisleistung) | WFS `imis.bfs.de/ogc/opendata/ows`, `opendata:odlinfo_odl_1h_latest`, GeoJSON | GeoNutzV / dl-de/by-2-0 (sitepolicy) | nächste Messstelle µSv/h, stündlich | klein | ja |
| DWD Pollenflug | `opendata.dwd.de/climate_environment/health/alerts/s31fg.json`, WMS `dwd:Pollenflug` | CC BY 4.0 | Belastung je Region, 3 Tage | klein | ja |
| DWD UV-Index | `…/health/alerts/uvi.json`, GRIB unter `…/health/forecasts/` | CC BY 4.0 | nächste Stadt / Raster | klein | ja |
| DWD Hitzewarntrend | `…/health/forecasts/heat/hwtrend_JJJJMMTT.json` | CC BY 4.0 | 8 Tage je Warnkreis | klein | ja |
| DWD Biowetter, gefühlte Temperatur | `…/health/alerts/biowetter.json`, `gt.json` | CC BY 4.0 | Hinweis je Region | klein | ja |
| DWD Waldbrand- und Graslandfeuerindex | `…/CDC/derived_germany/fire_danger_index/` | CC BY 4.0 | Stufe an nächster Station (Saison) | mittel | ja |
| DWD Warnungen je Gemeinde | WFS `maps.dwd.de/geoserver/dwd/ows`, `dwd:Warnungen_Gemeinden` | CC BY 4.0 | feiner als Kreiswarnungen | klein | ja (Punktfilter noch klären) |
| DWD Frosteindringtiefe, Bodenfeuchte (1 km) | `…/CDC/grids_germany/daily/frost_depth/`, `soil_moist/` | CC BY 4.0 | Frosttiefe für den Bau | mittel | ja |
| DWD Klimakennwerte 1 km (Hitze-, Frost-, Eistage, Dürreindex) | `…/CDC/grids_germany/multi_annual/` | CC BY 4.0 | Klimaprofil der Adresse | mittel | ja |
| DWD Globalstrahlung 1 km | `…/CDC/grids_germany/annual/radiation_global/` | CC BY 4.0 | grober PV-Ertrag überall | mittel | ja |
| Erdbeben GFZ GEOFON | FDSN `geofon.gfz.de/fdsnws/event/1/query` | CC BY 4.0 | Beben im Umkreis | klein | ja |
| PRTR (UBA) | `thru.de/…/prtr_2024.zip` | CC BY 4.0 | Industriebetriebe mit Emissionen im Umkreis | mittel | ja |
| Badegewässer (EEA) | discodata.eea.europa.eu, WISE_BWD | CC BY 4.0 | nächste Badestelle mit Klasse | klein | Lizenz ja, Dienst 503 |
| WRRL-Gewässerzustand (Länder) | z. B. Sachsen LfULG WFS | dl-de/by bzw. CC BY | Zustand des nächsten Gewässers | mittel–groß | Lizenz ja |

Nicht nutzbar: NINA/MoWaS (keine Lizenz gefunden), UFZ-Dürremonitor (nur wissenschaftlich/redaktionell; Ersatz DWD-Bodenfeuchte), sensor.community (DbCL/ODbL unklar, unkalibriert), UBA-Lärm (keine Lizenz), BGR-Erdbebendienst (404).

## Verkehr und Mobilität

| Quelle | Zugang | Lizenz | Nutzen | Aufwand | geprüft |
|---|---|---|---|---|---|
| Lkw-Parken an Autobahnen (DATEX II, statisch) | Mobilithek `mdp-api/files/aux/110000000002465001/…` (2.612 Plätze) | GeoNutzV | nächster Lkw-Parkplatz | klein | ja |
| Hamburg OGC-API: Gefahrgutstraßen, Tempo-Zonen, Verkehrsstärken (Kfz/Rad), Verkehrsmeldungen Polizei, Verkehrslage, Parkhäuser, StadtRAD, Fluglärmschutzbereich | `api.hamburg.de/datasets/v1/…` | dl-de/by-2-0 | viele Hamburger Ortsangaben, Fluglärm = Bauauflage | klein je Satz | ja |
| Verkehrsmeldungen BW (TIC3) und Bedarfsumleitungen BW | MobiData BW | dl-de/by bzw. dl-de/zero | Sperrungen im Umkreis | mittel | ja / Lizenz |
| Lärmschutzbereich BER | `inspire.brandenburg.de/services/laerm_wfs` | dl-de/by-2-0 | Bauauflage | klein | Lizenz |
| ParkAPI MobiData BW | `api.mobidata-bw.de/park-api/…` | je Quelle (nur offene filtern) | Parken | mittel | ja |
| GBFS Sharing (MobiData BW 106 Systeme, nextbike CC0) | `api.mobidata-bw.de/sharing/gbfs`, `gbfs.nextbike.net` | dl-de/by bzw. CC0 | Leihrad/Carsharing | mittel | ja |
| Radzählstellen (München, Hamburg, BW) | Stadtportale | dl-de/by | Radverkehr | mittel | Lizenz |
| ÖPNV-Güteklassen BW | MobiData BW | dl-de/by | Anbindungsgüte | klein | Lizenz |
| Tankerkönig | `creativecommons.tankerkoenig.de` | CC BY 4.0 | Spritpreise | klein, Schlüssel nötig | Lizenz |
| DB StaDa/FaSta (Aufzüge) | API-Marketplace | CC BY 4.0 | Aufzug defekt? | mittel, Schlüssel | Lizenz |
| GTFS-Realtime (gtfs.de) | `realtime.gtfs.de/realtime-free.pb` | unklar | Verspätungen | groß | erreichbar |

Nicht nutzbar: Autobahn-API (keine Lizenz; GeoNutzV nur am App-Eintrag – bei der Autobahn GmbH nachfragen), ParkenDD (meist ohne Lizenz), Stellplatzregelungen FID move (CC BY-NC), Mobilithek-Einträge „RESTRICTED_USE“ (Bayern-Baustellen, Leipzig, Hessen-Umleitungen, Berlin-Verkehrslage).

## Statistik, Wohnen, Soziales

| Quelle | Zugang | Lizenz | Nutzen | Aufwand | geprüft |
|---|---|---|---|---|---|
| Weitere Zensus-2022-Gitter (Heizungsart, Energieträger, Baujahr, Gebäudetyp, Wohnfläche, Haushaltsgröße, Eigentumsform …) | destatis.de/static/DE/zensus/gitterdaten/ | dl-de/by-2-0 | „Energie am Haus“ im 100-m-Gitter | klein (wie `build100.py`) | ja |
| Immobilienrichtwerte NRW | opengeodata.nrw.de …/boris/IRW/ | dl-de/zero-2-0 | €/m² Wohnfläche für Haus/Wohnung | mittel | ja |
| Grundstücksmarktdaten NRW | …/boris/GMD/GMDNRW_CSV.zip | dl-de/zero-2-0 | Preise je Gemeinde | klein | ja |
| Wohnlagen Mietspiegel Berlin | WFS `gdi.berlin.de/services/wfs/wohnlagenadr2026` | dl-de/zero-2-0 | Wohnlage an der Adresse | klein | ja |
| Bundestagswahl 2025 (Wahlbezirke, Kreise) | bundeswahlleiterin.de Open Data | Verbreitung mit Quellenangabe gestattet | Ergebnis je Gemeinde/Kreis | klein–mittel | ja |
| Krankenhausverzeichnis 2024 (Destatis) | destatis.de xlsx | mit Quellenangabe gestattet | Notfallstufe, Betten | mittel (Geokodierung) | ja |
| Regionalstatistik: Pkw nach Kraftstoff/E-Autos, Tourismus, Pflegeplätze, Kinderbetreuung, Schulen, Wohngeld, Flächennutzung | `regionalstatistik.de/genesisws/downloader/…` | dl-de/by-2-0 | neue Kreisebenen | klein | ja |
| Schulverzeichnis Berlin | WFS `gdi.berlin.de/services/wfs/schulen` | dl-de/zero-2-0 | amtliche Schulen | klein | ja |

Nicht nutzbar oder offen: INKAR (keine formale Lizenz, TLS-Fehler), BA-Statistik (eigene Bedingungen, keine stabilen Dateien), Handels-/Unternehmensregister (Personennamen), Immobilienrichtwerte Niedersachsen (Lizenz widersprüchlich), Einzel-Insolvenzbekanntmachungen (nicht zur Weiterverwendung freigegeben).

## Energie und 3D-Stadt

| Quelle | Zugang | Lizenz | Nutzen | Aufwand | geprüft |
|---|---|---|---|---|---|
| Solarpotenzialanalyse HH (Dachseiten, Gebäude) | `api.hamburg.de/datasets/v1/solarpotenzialanalyse` | dl-de/by-2-0 | „Lohnt PV auf meinem Dach?“ | klein | ja |
| Wärmekataster und Wärmepumpenpotenzial HH | `…/waermekataster_waermebedarf`, `…/waermepumpenpotenzial` | dl-de/by-2-0 | Wärmebedarf, WP-Eignung | klein | ja |
| Solarkataster NRW (Dach, Freifläche, Strahlung) | opengeodata.nrw.de …/solarkataster/ | dl-de/zero-2-0 | PV je Dach in NRW | mittel–groß | ja |
| Wärmestudie NRW, Gründachkataster NRW, Windpotenzialflächen NRW | opengeodata.nrw.de, wms.nrw.de | dl-de/zero-2-0 | Wärme, Wind | klein–groß | ja |
| Geothermie NRW (IS GT) | WMS `wms.nrw.de/gd/wms_nw_inspire-gt50` | dl-de/by-2-0 | Erdwärme in `v1/waerme` | klein | Lizenz |
| Berlin Umweltatlas: Gebäudeeignung Wärme, Fernwärme, Gas, Solaranlagen, Gründächer | WFS `gdi.berlin.de/services/wfs/…` | dl-de/zero-2-0 | Wärme, Solar | klein | Lizenz |
| Wärmeatlas Saarland, Wärmebedarf SH (100 m) | geoportal.saarland.de, service.gdi-sh.de | CC BY 4.0 | Wärmebedarf | klein | ja / Lizenz |
| Freiflächen-PV-Kulisse und Wind-Vorranggebiete Bayern | LfU-WMS, RISBY-WFS | CC BY 4.0 | Windpotenzial (Regionalplanung) | klein | Lizenz |
| LoD2 weiterer Länder | NRW, BY, NI, HE, ST, BB, RP, SL, HB, SN | dl-de bzw. CC BY 4.0 | 3D außerhalb Hamburgs | groß | Lizenz |
| Baumkataster Berlin, Köln, Leipzig | WFS der Städte | dl-de/zero bzw. dl-de/by | Bäume wie Hamburg | klein | ja |
| Hamburg Stadtmöblierung (WC mit Trinkbrunnen, Spielplätze, Grün) | OGC-API | dl-de/by bzw. dl-de/zero | Nahumfeld | klein | ja |

Nicht nutzbar: Hausumringe/Hauskoordinaten des BKG (nur an Behörden), Wasserstoff-Kernnetz (nur Bild), LGRB-BW (other-closed), Solar-Kataster Hessen (Lizenz ohne Text), Baumdaten Bonn/Düsseldorf (closed), Netzbetreiber je Ort (nichts Offenes).

## Länderdienste: neue Funde für bestehende Lücken (erste Suche)

| Thema | Land | Dienst | Lizenz | geprüft | Folge |
|---|---|---|---|---|---|
| Bodenrichtwerte | RP | WMS `geo5.service24.rlp.de/wms/RLP_VBORISFREE2026.fcgi`, Ebene `RLP_1`, nur `text/html` | dl-de/by-2-0 | ja (Mainz 3.070 €/m²) | `OHNE`-Begründung überholt, Adapter bauen |
| Bodenrichtwerte | ST | `geodatenportal.sachsen-anhalt.de/ows_st_lvermgeo_brw2026` | dl-de/by-2-0 (Nutzungsbedingungen LVermGeo) | Lizenz | Eintrag aus `OHNE` nehmen |
| Denkmäler | SL | WFS `geoportal.saarland.de/arcgis/services/Internet/Denkmalschutz/MapServer/WFSServer` | CC BY 4.0 | ja | `OHNE` überholt, Umkreis per WFS |
| Denkmalzonen | RP | WMS über geoportal.rlp.de owsproxy (Dienst 3102) | dl-de/by-2-0 | ja | ohne Einzeldenkmäler |
| Wasserschutz-/Überschwemmungsgebiete | SL | WMS `…/Internet/Wasser_Internet/MapServer/WMSServer` | CC BY 4.0 | ja | Teile `wsg`, `uesg` ergänzen |
| Wasserschutzgebiete | RP | WMS `geodienste-wasser.rlp-umwelt.de/maps/wsg/wms` | CC BY 4.0 (Dienst 4561; älterer Eintrag CC BY 3.0) | ja | frühere Annahme CC BY-SA neu prüfen |
| Bebauungspläne | HE (Wetteraukreis, Hochtaunus, Groß-Gerau, Limburg-Weilburg, Hünfeld …) | INSPIRE-Umsetzer-WMS `BP_Plan` | dl-de/by-2-0 (Hünfeld CC0) | ja | Register `STAEDTE` |
| Bergbau | SL | WMS `…/Internet/Bergbau_Internet/MapServer/WmsServer` | CC BY 4.0 | ja | in `v1/georisiko` |
| Straßenlärm | RP | WMS `map-umgebungslaerm.rlp-umwelt.de` | dl-de/by-2-0 | nur Runde 2017 | eher nicht |

Weiter nicht nutzbar: Bodenrichtwerte BW (kommerziell ausgeschlossen), SL (Stand 2018 ohne Lizenz), SH (nur Grundsteuerwerte); Denkmal BY (CC BY-ND); Wasserschutz MV (CC BY-SA), BW (Nutzungsvereinbarung); Bebauungspläne SL, Nordhessen (keine Lizenz); Flurstücke BY (kostenpflichtig); Altlasten Herne (Wartung).

## Länderdienste: gezielte Nachsuche je Land

(wird nach Abschluss der drei Nachsuchen ergänzt)
