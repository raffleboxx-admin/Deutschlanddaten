# Katalog weiterer offener Datenquellen für das Lagebild Deutschland

Stand: 9. Dezember 2026. Nur Recherche, keine Änderungen am Code.

## Lesehinweise

- **Status "per Aufruf geprüft"**: am 9.12.2026 aus dieser Cloud-Sitzung mit `curl` abgerufen, Antwort HTTP 200 mit plausiblem Inhalt. Geprüft ist damit Erreichbarkeit und Format, nicht die fachliche Richtigkeit.
- **Status "Dokumentation/Erinnerung, ungeprüft"**: nicht aufgerufen. URLs, Rhythmus und Lizenz stammen aus dem Gedächtnis und müssen vor dem Einbau an der Quelle nachgelesen werden.
- **Lizenzen**: Nur wo "in der Antwort genannt" steht, habe ich die Lizenz heute selbst gesehen. Alle anderen Lizenzangaben sind Erinnerung und vor Veröffentlichung auf der Seite des Herausgebers zu prüfen (Projektregel: jede Zahl braucht Quelle, Stand, Lizenz).
- **Aufwand**: klein = ein Pages-Function-Proxy plus Kartenebene, 1 bis 2 Tage. Mittel = Aufbereitung nötig (Join auf AGS, Kacheln, Cache), etwa eine Woche. Groß = eigene Pipeline, große Datenmengen oder Lizenzklärung je Land.
- CORS wurde nicht geprüft. Im Zweifel über `functions/api/live/...` durchreichen, wie bei Wetter und Pegel.

Bereits eingebaut und hier nicht wiederholt: PKS je Kreis, Unfallatlas, Zensus-Wohnwerte je Kreis, Bright Sky (Wetter, Warnungen), Pegelonline, UBA-Luftdaten v4, SMARD, Hamburg LoD2, OSM-Leitungen.

---

## A. Live-Quellen und Quellen mit kurzer Aktualisierung

### A1. Autobahn API (Die Autobahn GmbH des Bundes)
- **Inhalt**: je Autobahn Baustellen, Sperrungen, Verkehrsmeldungen, Lkw-Parkplätze, E-Ladestationen, Webcams. Jeder Eintrag mit Koordinate oder Ausdehnung, Titel, Beschreibung, Zeitraum.
- **Raum**: Punkt/Linie. **Rhythmus**: laufend (Meldungen von heute 05:29 Uhr in der Antwort).
- **Zugang**: `https://verkehr.autobahn.de/o/autobahn/` (Liste der Autobahnen), dann `/{A7}/services/{roadworks|closure|warning|parking_lorry|electric_charging_station|webcam}`. JSON, kein Schlüssel. Beschreibung bei bund.dev (autobahn.api.bund.dev, heute nicht aufgerufen).
- **Lizenz**: mir nicht bekannt, in der Antwort steht keine. Vor Veröffentlichung klären.
- **Status**: per Aufruf geprüft (roadworks A7: 457 kB; closure, warning, parking_lorry A1; Ladestationen A7). `webcam` für A7 lieferte eine leere Liste, Webcams sind also möglicherweise nicht mehr befüllt.
- **Aufwand**: klein bis mittel. Hindernis: rund 110 Autobahnen mal 5 Dienste, also Sammelabruf mit Cache (KV oder Cache API) statt Abruf im Browser; Lizenz offen.

### A2. NINA / MoWaS (Bundesamt für Bevölkerungsschutz und Katastrophenhilfe)
- **Inhalt**: amtliche Bevölkerungswarnungen: MoWaS, KATWARN, BIWAPP, DWD, Hochwasser (LHP), Polizei. Kartenübersicht und Details je Warnung, mehrsprachige Titel.
- **Raum**: Polygon/Kreis (Dashboard je Regionalschlüssel). **Rhythmus**: laufend.
- **Zugang**: `https://warnung.bund.de/api31/{mowas|katwarn|biwapp|dwd|lhp|police}/mapData.json`, `https://warnung.bund.de/api31/dashboard/{ARS 12-stellig}.json`, Details unter `/api31/warnings/{id}.json` und `.geojson` (Details heute nicht aufgerufen). JSON, kein Schlüssel.
- **Lizenz**: mir nicht bekannt. Die Schnittstelle ist die der NINA-App und nur bei bund.dev beschrieben, nicht als Open Data ausgewiesen.
- **Status**: per Aufruf geprüft (mowas mit einer laufenden Trinkwasserwarnung, dwd 19 kB, übrige Kanäle leer, Dashboard Hamburg leer). Der Proxy `nina.api.proxy.bund.dev` antwortete mit 502, ungeprüft.
- **Aufwand**: klein. Hindernis: Lizenz und Darstellungspflichten bei amtlichen Warnungen (vollständig, unverändert, mit Zeitstempel).

### A3. DWD Open Data: Pollenflug-Gefahrenindex
- **Inhalt**: 8 Pollenarten, heute/morgen/übermorgen, Stufen 0 bis 3.
- **Raum**: 27 Teilregionen. **Rhythmus**: täglich gegen 11 Uhr.
- **Zugang**: `https://opendata.dwd.de/climate_environment/health/alerts/s31fg.json`, kein Schlüssel. Beschreibung als PDF im selben Verzeichnis.
- **Lizenz**: DWD-Nutzungsbedingungen (GeoNutzV, Quellenangabe "Deutscher Wetterdienst"; nach meiner Erinnerung gleichgestellt mit CC BY 4.0), siehe dwd.de, Rechtliche Hinweise. Ungeprüft.
- **Status**: per Aufruf geprüft (Stand 8.12.2026 11:00).
- **Aufwand**: klein. Hindernis: Geometrie der Teilregionen muss besorgt und auf Kreise abgebildet werden. Im Winter überall 0.

### A4. DWD Open Data: UV-Gefahrenindex
- **Inhalt**: UV-Index für heute und zwei Folgetage. **Raum**: rund 40 Städte (Punkt). **Rhythmus**: täglich 07:30.
- **Zugang**: `https://opendata.dwd.de/climate_environment/health/alerts/uvi.json`. **Lizenz**: wie A3.
- **Status**: per Aufruf geprüft. **Aufwand**: klein. Hindernis: nur Städte, keine Fläche; im Winter 0.

### A5. DWD Open Data: Niederschlagsradar (Komposit RV)
- **Inhalt**: Radarkomposit mit 2 Stunden Vorhersage, 1-km-Raster. **Rhythmus**: alle 5 Minuten.
- **Zugang**: `https://opendata.dwd.de/weather/radar/composite/rv/` (tar mit Binärdateien, je rund 0,8 MB). Einfacher: WMS `https://maps.dwd.de/geoserver/dwd/wms` (Ebenennamen aus GetCapabilities lesen; ich habe sie nicht ausgewertet). Bright Sky bietet zusätzlich `/radar` (nicht aufgerufen).
- **Lizenz**: wie A3.
- **Status**: per Aufruf geprüft (Verzeichnis mit aktuellen Dateien, WMS-Capabilities 1 MB).
- **Aufwand**: klein über WMS als Rasterebene in MapLibre, mittel bei eigener Dekodierung. Hindernis: Last auf dem DWD-GeoServer bei öffentlicher Seite, daher Kacheln cachen.

### A6. DWD GeoServer: Warnungen je Gemeinde, weitere Karten
- **Inhalt**: Warnpolygone je Gemeinde (feiner als die Kreiswarnungen aus Bright Sky), dazu viele weitere Ebenen (Satellit, Blitze nicht, Waldbrand- und Graslandfeuerindex nach meiner Erinnerung als WMS-Ebenen, ungeprüft).
- **Zugang**: WFS `https://maps.dwd.de/geoserver/dwd/ows?service=WFS&version=2.0.0&request=GetFeature&typeName=dwd:Warnungen_Gemeinden&outputFormat=application/json`. Rohdaten als CAP unter `https://opendata.dwd.de/weather/alerts/cap/`.
- **Lizenz**: wie A3. **Status**: per Aufruf geprüft (WFS und CAP-Verzeichnis).
- **Aufwand**: klein. Hindernis: Überschneidung mit der vorhandenen Warn-Ebene, also ersetzen statt verdoppeln.

### A7. DWD: Hitzewarnungen, Gefühlte Temperatur, Biowetter, Waldbrandgefahrenindex
- **Inhalt**: Verzeichnis `https://opendata.dwd.de/climate_environment/health/forecasts/` enthält `heat/` und `pollen/`; `health/alerts/` enthält Biowetter und gefühlte Temperatur. Waldbrandgefahrenindex (WBI): genauer Pfad mir nicht sicher bekannt, vermutlich nur als WMS-Ebene oder Stationsliste.
- **Raum**: Kreis (Hitze), Region (Biowetter), Station/Raster (WBI). **Rhythmus**: täglich, WBI nur März bis Oktober.
- **Status**: Verzeichnisse per Aufruf geprüft, Inhalte und WBI ungeprüft. **Aufwand**: klein bis mittel.

### A8. Länderübergreifendes Hochwasserportal (LHP, Hochwasserzentralen der Länder)
- **Inhalt**: Hochwasserlage an den Pegeln aller Länder (Klassen 1 bis 4) und regionale Hochwasserwarnungen. Ergänzt Pegelonline (nur Bundeswasserstraßen) um die Landespegel.
- **Raum**: Punkt (Pegel), Polygon (Warngebiete). **Rhythmus**: laufend (Stand in der Antwort 06:48 Uhr).
- **Zugang**: `https://api.hochwasserzentralen.de/public/v1/data/stations` und `/data/alerts`, GeoJSON, kein Schlüssel. Die Antwort nennt sich "1.0 beta, 2025-02-04".
- **Lizenz**: CC BY 4.0, in der Antwort genannt.
- **Status**: per Aufruf geprüft.
- **Aufwand**: klein. Hindernis: Beta-Schnittstelle, kann sich ändern; Pegel doppelt mit Pegelonline, also zusammenführen.

### A9. ODL-Messnetz (Bundesamt für Strahlenschutz)
- **Inhalt**: Gamma-Ortsdosisleistung an rund 1.700 Sonden, Stundenwerte, kosmischer und terrestrischer Anteil.
- **Raum**: Punkt. **Rhythmus**: stündlich.
- **Zugang**: WFS `https://www.imis.bfs.de/ogc/opendata/ows?service=WFS&version=1.1.0&request=GetFeature&typeName=opendata:odlinfo_odl_1h_latest&outputFormat=application/json`, kein Schlüssel.
- **Lizenz**: nach meiner Erinnerung Datenlizenz Deutschland Namensnennung 2.0, beschrieben unter odlinfo.bfs.de, Datenschnittstelle. Ungeprüft.
- **Status**: per Aufruf geprüft (Messwert 04 bis 05 Uhr UTC).
- **Aufwand**: klein. Hindernis: Einordnung im Text nötig (Werte schwanken natürlich, Regen erhöht sie), sonst entstehen Fehlalarme.

### A10. Erdbeben (GFZ GEOFON; BGR)
- **Inhalt**: Ereignisse mit Zeit, Ort, Tiefe, Magnitude. **Raum**: Punkt. **Rhythmus**: Minuten nach dem Ereignis.
- **Zugang**: FDSN `https://geofon.gfz.de/fdsnws/event/1/query?starttime=...&minlatitude=47&maxlatitude=55&minlongitude=5&maxlongitude=15&format=text`, kein Schlüssel. BGR: meine geratene FDSN-Adresse unter seismologie.bgr.de lieferte 404; richtige Adresse mir nicht bekannt.
- **Lizenz**: GEOFON nach meiner Erinnerung CC BY 4.0, ungeprüft.
- **Status**: GFZ per Aufruf geprüft (ein Ereignis ML 2,9 am 4.12.2026 bei 48,39 N 8,42 E). BGR ungeprüft.
- **Aufwand**: klein. Hindernis: GEOFON erfasst kleine deutsche Beben unvollständig; dafür wären BGR oder die Landeserdbebendienste nötig.

### A11. Kraftstoffpreise: Tankerkönig (MTS-K des Bundeskartellamts)
- **Inhalt**: aktuelle Preise E5, E10, Diesel aller rund 15.000 Tankstellen, Öffnungsstatus.
- **Raum**: Punkt. **Rhythmus**: Minuten.
- **Zugang**: `https://creativecommons.tankerkoenig.de/json/list.php?lat=..&lng=..&rad=..&type=all&apikey=...`, JSON. Kostenloser persönlicher Schlüssel nötig; Umkreis höchstens 25 km. Historie als Tagesdateien (Repository bei Tankerkönig, Adresse heute nicht geprüft).
- **Lizenz**: CC BY 4.0, in der Antwort genannt.
- **Status**: per Aufruf geprüft mit dem öffentlichen Demo-Schlüssel der Dokumentation (lieferte Hamburger Stationen mit Preisen; ob Demo-Preise echt sind, ist offen).
- **Aufwand**: klein für "Tankstellen in der Nähe", mittel für einen Kreis-Mittelwert (täglicher Sammellauf aus den Historiendateien). Hindernis: Schlüssel als Secret in Pages, Abrufgrenzen, kein Dauerabruf ganzer Flächen.

### A12. Energy-Charts API (Fraunhofer ISE)
- **Inhalt**: Börsenstrompreis Day-Ahead, Erzeugung nach Energieträger, Ampel für Anteil erneuerbarer Energien. Ergänzt SMARD um Preise und eine einfache Schnittstelle.
- **Raum**: national/Gebotszone. **Rhythmus**: 15 Minuten.
- **Zugang**: `https://api.energy-charts.info/price?bzn=DE-LU&start=..&end=..`, `/public_power?country=de`, JSON, kein Schlüssel.
- **Lizenz**: Preise CC BY 4.0 mit Quelle Bundesnetzagentur/SMARD, in der Antwort genannt; für andere Endpunkte einzeln prüfen.
- **Status**: per Aufruf geprüft. **Aufwand**: klein. Hindernis: national, keine Karte, eher Kennzahl im Live-Abschnitt.

### A13. Nahverkehr bundesweit: DELFI-Sollfahrplan und GTFS-Realtime (DELFI e.V.; Aufbereitung gtfs.de)
- **Inhalt**: Fahrplan aller Busse und Bahnen in Deutschland als GTFS, dazu Echtzeit-Abweichungen.
- **Raum**: Haltestelle/Linie. **Rhythmus**: Fahrplan wöchentlich, Echtzeit laufend.
- **Zugang**: `https://download.gtfs.de/germany/free/latest.zip` (370 MB), `https://realtime.gtfs.de/realtime-free.pb` (20 MB Protobuf), kein Schlüssel. Original: DELFI-Portal und Mobilithek (Anmeldung).
- **Lizenz**: nach Angabe von gtfs.de CC BY 4.0 (Quelle DELFI), heute nicht nachgelesen.
- **Status**: per Aufruf geprüft (beide Dateien werden ausgeliefert, Echtzeitdatei mit Datum 20261209).
- **Aufwand**: groß bundesweit (20 MB je Abruf sprengen eine Pages Function, es braucht einen Worker mit Cron und R2/Durable Object), mittel für Hamburg allein (hvv-GTFS im Transparenzportal, Bahnen nach Fahrplan bewegen). Hindernis: Datenmenge; Projektregel beachten: hvv-Echtzeit (Geofox) nicht zeigen, solange die Bedingungen ungeprüft sind. Ob die DELFI-Echtzeitdaten hvv-Echtzeit enthalten und wie sie lizenziert sind, ist ebenfalls zu klären.

### A14. Deutsche Bahn
- **Inhalt**: Fahrplan und Verspätungen (Timetables API), Stationsdaten, Aufzüge (FaSta), Parkplätze.
- **Zugang**: DB API Marketplace `https://developers.deutschebahn.com/` mit Anmeldung und Schlüssel. Der freie Proxy `v6.db.transport.rest` antwortete hier mit 502 und gilt nach meiner Erinnerung seit 2025 als unzuverlässig.
- **Lizenz**: je API, überwiegend CC BY 4.0, ungeprüft.
- **Status**: Dokumentation/Erinnerung, ungeprüft; transport.rest von hier nicht erreichbar.
- **Aufwand**: mittel. Hindernis: Schlüssel, Kontingente, Abfrage nur je Bahnhof.

### A15. Flugverkehr
- **adsb.lol**: `https://api.adsb.lol/v2/point/{lat}/{lon}/{Radius nm}`, JSON, kein Schlüssel, Daten nach Angabe des Projekts unter ODbL (ungeprüft). Per Aufruf geprüft (Flugzeuge um Hamburg). Gemeinschaftsprojekt, keine Behörde, keine Verfügbarkeitszusage.
- **OpenSky Network**: `https://opensky-network.org/api/states/all`. Verbindung von hier zurückgesetzt, ungeprüft. Nutzungsbedingungen erlauben nach meiner Erinnerung nur nichtkommerzielle Forschung, für eine öffentliche Seite also fraglich.
- **Aufwand**: klein. Hindernis: keine amtliche Quelle; passt zur 3D-Ansicht, hat aber wenig Sachwert.

### A16. Hamburg: Urban Data Platform
- **Inhalt**: OGC API Features mit mehreren hundert Datensätzen (`https://api.hamburg.de/datasets/v1/`), SensorThings-Echtzeit (`https://iot.hamburg.de/v1.1/`: StadtRad-Stationen, nach meiner Erinnerung auch Verkehrszählung per Infrarot, E-Ladepunkte, Parkhäuser), Transparenzportal als CKAN (`https://suche.transparenz.hamburg.de/api/3/action/package_search?q=...`): Baumkataster (279 Treffer zur Suche), Straßenbäume, LoD2/LoD3, DGM1, Lärmkarten, Bodenrichtwerte, Schulen, hvv-GTFS.
- **Raum**: Punkt bis Flurstück. **Rhythmus**: Echtzeit bis jährlich.
- **Lizenz**: überwiegend Datenlizenz Deutschland Namensnennung 2.0 (im CKAN-Treffer genannt: `dl-de-by-2.0`).
- **Status**: per Aufruf geprüft (alle drei Zugänge).
- **Aufwand**: klein je Ebene. Das ist die ergiebigste Einzelquelle für den Stadtzwilling Hamburg. Hindernis: Auswahl, nicht Technik.

### A17. Intensivregister (DIVI / RKI)
- **Inhalt**: Meldungen je Krankenhausstandort (715 Standorte): Lage, Auslastungsampel der Intensivbetten.
- **Raum**: Punkt; Zeitreihen je Kreis als CSV. **Rhythmus**: täglich.
- **Zugang**: `https://www.intensivregister.de/api/public/intensivregister`, JSON, kein Schlüssel. Die CSV-Zeitreihe auf dem Azure-Speicher war von hier nicht erreichbar (502).
- **Lizenz**: mir nicht bekannt. Die Adresse ist die Schnittstelle der Webseite, nicht als Open Data ausgewiesen.
- **Status**: per Aufruf geprüft (JSON), Lizenz offen.
- **Aufwand**: klein. Hindernis: Lizenz; Aussagekraft seit Ende der Pandemie gering.

### A18. RKI: Infektionsdaten
- **Inhalt**: SurvStat (meldepflichtige Krankheiten je Kreis und Woche), GitHub-Organisation `robert-koch-institut` mit Datensätzen zu Atemwegserkrankungen (GrippeWeb, ARE-Konsultationsinzidenz), Abwassersurveillance AMELAG (Standorte von Kläranlagen), COVID-19 je Kreis, Impfquoten.
- **Raum**: Kreis, Land, Kläranlage. **Rhythmus**: wöchentlich.
- **Zugang**: GitHub (CSV/TSV), SurvStat unter survstat.rki.de (Webabfrage, SOAP-Dienst). Meine geratenen Repository-Pfade lieferten 404; genaue Namen vor Nutzung auf github.com/robert-koch-institut nachsehen.
- **Lizenz**: nach meiner Erinnerung CC BY 4.0 für die GitHub-Datensätze.
- **Status**: Dokumentation/Erinnerung, ungeprüft.
- **Aufwand**: mittel. Hindernis: kleine Fallzahlen je Kreis (gleiches Problem wie bei der PKS), SurvStat ohne bequeme Schnittstelle.

### A19. Bürgersensoren: sensor.community und openSenseMap
- **Inhalt**: Feinstaub, Temperatur, Feuchte, Lärm aus privaten Sensoren. Dichter als das UBA-Netz, aber unkalibriert.
- **Zugang**: `https://data.sensor.community/static/v2/data.dust.min.json` (alle Sensoren weltweit, mehrere MB), `https://api.opensensemap.org/` (17.251 Boxen laut `/stats`). Kein Schlüssel.
- **Lizenz**: sensor.community nach meiner Erinnerung Database Contents License (DbCL) 1.0, openSenseMap PDDL 1.0. Ungeprüft.
- **Status**: per Aufruf geprüft. **Aufwand**: klein bis mittel. Hindernis: Datenqualität; deutlich von amtlichen Messungen trennen.

### A20. Mobilithek (Bundesministerium für Verkehr)
- **Inhalt**: nationaler Zugangspunkt für Mobilitätsdaten: Verkehrslage und Baustellen der Länder (DATEX II), Parkdaten, Ladepunkt-Belegung (seit der AFIR-Pflicht 2025 zunehmend), ÖPNV-Daten, Zählstellen.
- **Zugang**: `https://mobilithek.info/`, Katalog offen, die meisten Angebote brauchen Anmeldung und ein Abonnement je Angebot, teils Maschinenzertifikat. Formate DATEX II (XML), GTFS, NeTEx, SIRI.
- **Lizenz**: je Angebot verschieden.
- **Status**: Startseite erreichbar, Inhalte ungeprüft.
- **Aufwand**: groß. Hindernis: Anmeldung, uneinheitliche Formate und Lizenzen je Anbieter.

### A21. Ladesäulenregister (Bundesnetzagentur)
- **Inhalt**: alle gemeldeten öffentlichen Ladepunkte mit Koordinate, Leistung, Steckertyp, Betreiber, Inbetriebnahme. Keine Belegung.
- **Raum**: Punkt. **Rhythmus**: etwa monatlich.
- **Zugang**: Download als CSV/XLSX von der Seite "E-Mobilität: Ladesäulenkarte" auf bundesnetzagentur.de. Die genaue Dateiadresse wechselt; meine geratene Adresse lieferte 404, also auf der Seite nachsehen.
- **Lizenz**: nach meiner Erinnerung CC BY 4.0. Ungeprüft.
- **Status**: Dokumentation/Erinnerung, ungeprüft.
- **Aufwand**: klein (rund 100.000 Punkte, als Kacheln oder geclustertes GeoJSON, dazu Kennzahl "Ladepunkte je 1.000 Einwohner" je Kreis).

### A22. Marktstammdatenregister (Bundesnetzagentur)
- **Inhalt**: alle Strom- und Gaserzeugungsanlagen: PV, Wind, Biomasse, Speicher, Kraftwerke, mit Leistung, Inbetriebnahme, Gemeinde; Koordinaten nur für größere Anlagen (kleine PV ohne genaue Lage).
- **Raum**: Punkt bzw. Gemeinde. **Rhythmus**: täglich neuer Gesamtauszug.
- **Zugang**: `https://www.marktstammdatenregister.de/MaStR/Datendownload` (Gesamtdatenexport XML als ZIP, mehrere GB entpackt), kein Schlüssel; SOAP-Webdienst mit Anmeldung. Hilfsprojekt: Python-Paket `open-mastr`.
- **Lizenz**: Datenlizenz Deutschland Namensnennung 2.0 nach meiner Erinnerung. Ungeprüft.
- **Status**: Download-Seite per Aufruf erreichbar, Datei nicht geladen.
- **Aufwand**: mittel. Hindernis: Größe des XML-Auszugs; Ergebnis wären Windräder als Punkte (gut für 3D) und installierte Leistung je Kreis.

### A23. Grundwasser, Badegewässer
- **Grundwasser**: keine bundesweite Schnittstelle. Je Land eigene Portale (z. B. Gewässerkundlicher Dienst Bayern, ELWAS NRW, NLWKN). Bundesweite Übersicht nur als Auswertung Dritter. Aufwand groß.
- **Badegewässer**: jährliche EU-Einstufung je Badestelle über die Europäische Umweltagentur (Download, Punkt, frei nutzbar nach EEA-Regeln); aktuelle Messwerte nur je Land. Aufwand klein für die EU-Jahresdaten, groß für aktuelle Werte.
- **Status**: Dokumentation/Erinnerung, ungeprüft, keine URLs geprüft.

### A24. Verkehrszählung
- **BASt**: automatische Dauerzählstellen an Autobahnen und Bundesstraßen, Stundenwerte je Jahr als Download (bast.de), Punkt, jährlich. Lizenz nach meiner Erinnerung DL-DE-BY-2.0. Ungeprüft.
- **Radzählstellen**: je Stadt (Hamburg über iot.hamburg.de, andere über Eco-Counter-Portale). Ungeprüft.
- **Aufwand**: mittel.

---

## B. Statistik je Kreis, Gemeinde oder Gitter

### B1. Regionaldatenbank Deutschland (Statistische Ämter des Bundes und der Länder)
- **Inhalt**: mehrere hundert Tabellen je Kreis, viele je Gemeinde: Bevölkerung nach Alter, Wanderungen, verfügbares Einkommen (VGR der Länder), BIP, Baulandpreise (Kaufwerte für Bauland), Baufertigstellungen, Tourismus, Kfz-Bestand, Flächennutzung, Sozialleistungen, Schulabgänger, Krankenhausbetten, Steuerkraft.
- **Rhythmus**: jährlich, Stand je Tabelle ein bis zwei Jahre zurück.
- **Zugang**: `https://www.regionalstatistik.de/genesisws/rest/2020/` (GENESIS-REST, JSON oder CSV/ffcsv). Kostenlose Anmeldung nötig, Zugangsdaten bzw. Token im Kopf der Anfrage. Gleiches Schema bei Destatis (`https://www-genesis.destatis.de/genesisWS/rest/2020/`) und Zensus (`https://ergebnisse.zensus2022.de/api/rest/2020/`).
- **Lizenz**: Datenlizenz Deutschland Namensnennung 2.0 (Erinnerung; steht im Impressum der Datenbank).
- **Status**: alle drei Endpunkte per Aufruf erreichbar (`helloworld/whoami`), Tabellenabruf ohne Zugang nicht geprüft.
- **Aufwand**: klein je Tabelle, weil die vorhandene Struktur (`ebenen.json`, `kreise.json`) genau dafür gebaut ist. Hindernis: Gebietsstände (AGS-Änderungen), Tabellen über 400 Kreise brauchen teils Auftragsabruf.

### B2. Statistik der Bundesagentur für Arbeit
- **Inhalt**: Arbeitslose und Quote, Unterbeschäftigung, gemeldete Stellen, Bürgergeld-Bezug, Beschäftigte, Pendler, Entgelte (Median) je Kreis; Arbeitslose auch je Gemeinde.
- **Rhythmus**: monatlich (Arbeitsmarkt), jährlich (Entgelte, Pendler).
- **Zugang**: `https://statistik.arbeitsagentur.de/` unter "Statistiken nach Regionen", Excel/CSV-Downloads, keine dokumentierte offene Schnittstelle. Kein Schlüssel.
- **Lizenz**: eigene Nutzungsbedingungen der BA-Statistik (Vervielfältigung mit Quellenangabe erlaubt), Wortlaut dort nachlesen.
- **Status**: Seite per Aufruf erreichbar, Dateien ungeprüft.
- **Aufwand**: mittel. Hindernis: Excel-Dateien mit wechselnden Adressen, also monatlicher halbautomatischer Lauf. Die monatliche Arbeitslosenquote wäre die aktuellste Kreisstatistik im Projekt.

### B3. INKAR (Bundesinstitut für Bau-, Stadt- und Raumforschung)
- **Inhalt**: rund 600 fertig berechnete Indikatoren je Kreis und Gemeindeverband: Erreichbarkeit (Fahrzeit zu Krankenhaus, Oberzentrum, Autobahn), Ärzte je Einwohner, Einkommen, Lebenserwartung, Breitband, Siedlungsdichte.
- **Rhythmus**: jährlich. **Zugang**: `https://www.inkar.de/`, CSV-Export; eine inoffiziell genutzte JSON-Schnittstelle existiert nach meiner Erinnerung, ohne Dokumentation.
- **Lizenz**: Datenlizenz Deutschland Namensnennung 2.0 (Erinnerung).
- **Status**: von hier TLS-Fehler beim Aufruf, ungeprüft.
- **Aufwand**: klein. Schnellster Weg zu vielen neuen Ebenen. Hindernis: Indikatoren sind abgeleitet; Originalquelle und Stand je Indikator mitführen.

### B4. Zensus 2022 Gitterdaten (Statistische Ämter)
- **Inhalt**: Bevölkerung, Alter, Staatsangehörigkeit, Miete, Leerstand, Eigentum, Heizungsart, Baujahr, Wohnfläche im 100-m-, 1-km- und 10-km-Gitter.
- **Zugang**: `https://www.zensus2022.de/` unter Ergebnisse, Gitterdaten, CSV in ZIP, kein Schlüssel. **Lizenz**: Datenlizenz Deutschland Namensnennung 2.0.
- **Status**: Seite per Aufruf erreichbar, Dateien ungeprüft.
- **Aufwand**: mittel (1 km) bis groß (100 m: mehrere Millionen Zellen, PMTiles auf R2, Geheimhaltungszellen ausweisen). Steht bereits als Punkt 3 in der Projektplanung und schließt die Lücke "Karte zoomt bis zum Haus, Daten nicht".

### B5. Wahlergebnisse (Die Bundeswahlleiterin; Landeswahlleiter)
- **Inhalt**: Bundestagswahl 2025 und Europawahl 2024 je Wahlkreis und je Gemeinde bzw. Wahlbezirk, Strukturdaten der Wahlkreise.
- **Zugang**: `https://www.bundeswahlleiterin.de/bundestagswahlen/2025/ergebnisse/opendata.html`, CSV/XML, kein Schlüssel. **Lizenz**: Datenlizenz Deutschland Namensnennung 2.0 (Erinnerung).
- **Status**: Seite per Aufruf erreichbar.
- **Aufwand**: klein bis mittel. Hindernis: Wahlkreise sind nicht Kreise; für die Kreiskarte die Gemeindeergebnisse auf Kreise summieren (Briefwahlbezirke beachten).

### B6. Breitbandatlas / Gigabit-Grundbuch (Bundesnetzagentur)
- **Inhalt**: Festnetzverfügbarkeit nach Bandbreite und Technik (Glasfaser, Kabel), Mobilfunkabdeckung 4G/5G, Funklöcher.
- **Raum**: Gemeinde und 100-m-Gitter (Festnetz), Raster (Mobilfunk). **Rhythmus**: halbjährlich.
- **Zugang**: `https://gigabitgrundbuch.bund.de/GIGA/DE/Breitbandatlas/start.html`, Downloads (CSV/GeoPackage) und Kartendienste; genaue Dateiadressen nicht geprüft.
- **Lizenz**: mir nicht sicher bekannt, auf der Download-Seite nachlesen.
- **Status**: Seite per Aufruf erreichbar. **Aufwand**: klein je Kreis oder Gemeinde, mittel als Gitter.

### B7. Bodenrichtwerte (BORIS-D, Gutachterausschüsse der Länder)
- **Inhalt**: Bodenrichtwert in Euro je m² je Zone, Stichtag meist 1.1., jährlich oder zweijährlich.
- **Zugang**: `https://www.bodenrichtwerte-boris.de/` (Ansicht), Daten je Land als WMS/WFS oder Download. Offen u. a. Hamburg, Berlin, NRW, Brandenburg, Sachsen, Thüringen, Niedersachsen (nach meiner Erinnerung); Bayern und Baden-Württemberg uneinheitlich bzw. kostenpflichtig.
- **Lizenz**: je Land (DL-DE-BY-2.0 oder DL-DE-Zero-2.0), nicht einheitlich.
- **Status**: Dokumentation/Erinnerung, ungeprüft.
- **Aufwand**: klein für Hamburg, groß bundesweit. Hindernis: 16 Länder, kein bundesweiter offener Abzug.

### B8. Lärmkarten (Eisenbahn-Bundesamt; Länder; UBA)
- **Inhalt**: Umgebungslärm 4. Runde 2022: Schiene (EBA), Hauptverkehrsstraßen, Ballungsräume, Flughäfen als Isophonen-Flächen (LDEN, LNight), dazu Betroffenenzahlen je Gemeinde.
- **Zugang**: EBA-Geoportal `https://geoportal.eisenbahn-bundesamt.de/` (WMS, Download); Straßenlärm je Land; Hamburg im Transparenzportal. Adressen der Dienste nicht geprüft.
- **Lizenz**: EBA nach meiner Erinnerung DL-DE-BY-2.0. Ungeprüft.
- **Status**: Dokumentation/Erinnerung, ungeprüft.
- **Aufwand**: klein als WMS-Ebene (Schiene bundesweit, Straße Hamburg), groß als eigene Kacheln bundesweit.

### B9. Hochwassergefahrenkarten (Länder, zusammengeführt bei der Bundesanstalt für Gewässerkunde)
- **Inhalt**: Überflutungsflächen für häufiges, mittleres (HQ100) und extremes Hochwasser.
- **Zugang**: BfG-Geoportal (`https://geoportal.bafg.de/`, Karte "Hochwasserrisikomanagement", WMS), Daten der Länder einzeln. Adressen der Dienste nicht geprüft.
- **Lizenz**: je Land. **Status**: Dokumentation/Erinnerung, ungeprüft.
- **Aufwand**: klein als WMS, groß als eigene Daten. Sehr hoher Nutzwert an der Adresse ("liegt mein Haus im HQ100-Gebiet").

### B10. Krankenhäuser, Ärzte, Schulen, Kitas
- **Krankenhäuser**: Krankenhausverzeichnis (Destatis, Excel, jährlich, Adresse ohne Koordinate); Bundes-Klinik-Atlas (BMG/IQTIG, Webseite, keine dokumentierte offene Schnittstelle); Standorte mit Koordinate aus dem Intensivregister (A17) oder OSM.
- **Ärzte**: KBV-Gesundheitsdaten (`https://gesundheitsdaten.kbv.de/`), Arztdichte je Kreis bzw. Planungsbereich, jährlich; Lizenz mir nicht bekannt. Einzelpraxen nur über die Arztsuche (nicht offen).
- **Schulen**: keine bundesweite amtliche Liste; je Land (Hamburg, Berlin, NRW offen). Das Projekt jedeschule.codefor.de sammelt sie, Lizenz je Land.
- **Status**: Dokumentation/Erinnerung, ungeprüft.
- **Aufwand**: klein über OSM-Punkte plus Kreisquote aus INKAR, groß aus amtlichen Einzelquellen.

### B11. Verwaltungsgrenzen, Gelände, Landbedeckung (BKG, Copernicus)
- **VG250 / VG25**: Grenzen bis Gemeinde, `https://daten.gdz.bkg.bund.de/produkte/vg/vg250_ebenen_0101/aktuell/` (per Aufruf geprüft, Stand Juli 2026). Lizenz DL-DE-BY-2.0 (Erinnerung; neuere BKG-Produkte CC BY 4.0).
- **DGM200**: `https://daten.gdz.bkg.bund.de/produkte/dgm/dgm200/aktuell/` (per Aufruf geprüft, 34 MB GeoTIFF). Für 3D-Gelände ausreichend im Deutschland-Maßstab; DGM1 offen je Land. Alternativ fertige Terrain-Kacheln (z. B. Mapterhorn, Copernicus GLO-30), ungeprüft.
- **basemap.de**: amtliche Vektorkacheln und WMS, `https://sgx.geodatenzentrum.de/wms_basemapde` (per Aufruf geprüft). Lizenz CC BY 4.0 (Erinnerung). Könnte OpenFreeMap als amtliche Grundkarte ergänzen.
- **Landbedeckung**: CORINE Land Cover 2018 (Copernicus, 100 m bzw. 25 ha, frei und offen mit Quellenangabe), LBM-DE des BKG. Ungeprüft.
- **Aufwand**: klein (Grenzen, WMS), mittel (Gelände in MapLibre als raster-dem), mittel (Flächenanteile je Kreis).

### B12. Schutzgebiete (Bundesamt für Naturschutz)
- **Inhalt**: Naturschutzgebiete, Nationalparke, Natura 2000, Landschaftsschutzgebiete, Biosphärenreservate.
- **Zugang**: WMS/WFS unter geodienste.bfn.de. Meine geratene WFS-Adresse lieferte eine 403-Seite des BfN ("Zugriff verweigert"); richtige Dienstadresse im Geoportal des BfN nachsehen.
- **Lizenz**: DL-DE-BY-2.0 (Erinnerung). **Status**: ungeprüft. **Aufwand**: klein als WMS, mittel als Kacheln.

### B13. LoD2-Gebäude weiterer Länder, Hauskoordinaten, ALKIS
- **LoD2**: inzwischen in fast allen Ländern offen (CityGML, 1-km- oder 2-km-Kacheln). NRW: `https://www.opengeodata.nrw.de/produkte/geobasis/3dg/lod2_gml/` (per Aufruf geprüft, DL-DE-Zero-2.0 nach Erinnerung). Berlin, Brandenburg, Sachsen, Thüringen, Hessen, Niedersachsen, Bayern (seit 2023, CC BY 4.0) ebenfalls offen nach meiner Erinnerung; Baden-Württemberg seit 2024/25. Bundesweit zusammengeführt verkauft das BKG (LoD2-DE), nicht offen.
- **Hauskoordinaten / ALKIS**: offen in NRW, Berlin, Hamburg, Brandenburg, Sachsen, Thüringen u. a., nicht bundesweit. Die bundesweite Sammlung (HK-DE) ist kostenpflichtig. Für die Adresssuche bleibt Photon/OSM die praktikable Lösung.
- **Aufwand**: groß. Hindernis: je Land eigenes Format, eigene Kachelung, eigene Lizenz; bundesweit dreistellige GB. Empfehlung: Stadt für Stadt mit der vorhandenen Hamburg-Pipeline.

### B14. OSM-abgeleitete Punkte
- **Inhalt**: Apotheken, Ärzte, Schulen, Kitas, Supermärkte, Spielplätze, Haltestellen, Defibrillatoren, Trinkbrunnen, Toiletten.
- **Zugang**: Geofabrik-Auszug Deutschland (PBF, täglich) oder Overpass API (nur für kleine Abfragen). OpenFreeMap-Kacheln enthalten bereits eine POI-Ebene. **Lizenz**: ODbL, Nennung "© OpenStreetMap-Mitwirkende".
- **Status**: Dokumentation/Erinnerung, heute nicht aufgerufen.
- **Aufwand**: klein über die vorhandenen Kacheln (Ebene `poi` einblenden), mittel für Kennzahlen je Kreis. Hindernis: Vollständigkeit schwankt regional, also keine Rangaussagen daraus.

### B15. Weitere Statistik mit Kreisbezug (alle ungeprüft, aus Erinnerung)
- **Kraftfahrt-Bundesamt**: Fahrzeugbestand und Anteil E-Autos je Zulassungsbezirk, jährlich, Excel, kba.de.
- **UBA / Länder**: Jahreswerte Luft je Station (bereits über die UBA-API erreichbar: `annualbalances`).
- **Destatis Mikrozensus / Mieten**: nur Land oder Großstadt, nicht je Kreis.
- **Deutschlandatlas** (deutschlandatlas.bund.de): aufbereitete Kreisindikatoren mit Download, gute Fundgrube, Quelle je Karte verschieden.
- **Wegweiser Kommune** (Bertelsmann Stiftung): Gemeindeindikatoren mit Schnittstelle, Lizenz prüfen, keine Behörde.
- **Thünen-Landatlas**: Erreichbarkeit und Daseinsvorsorge je Kreis und Gemeinde.
- **GovData** (`https://ckan.govdata.de/api/3/action/package_search`, per Aufruf geprüft): Suchkatalog über Bund, Länder und Kommunen, nützlich zum Auffinden, selbst keine Datenquelle.

---

## C. Was heute nicht funktionierte

| Adresse | Ergebnis | Folge |
|---|---|---|
| `nina.api.proxy.bund.dev` | 502 vom Proxy | ungeprüft; `warnung.bund.de` direkt geht |
| `opensky-network.org` | Verbindung zurückgesetzt | ungeprüft |
| `v6.db.transport.rest` | 502 vom Proxy | ungeprüft |
| `diviexchange.blob.core.windows.net` | 502 vom Proxy | ungeprüft |
| `www.inkar.de` | TLS-Fehler | ungeprüft |
| `geodienste.bfn.de` (geratene WFS-Adresse) | 403-Seite des BfN | Adresse falsch oder gesperrt |
| `seismologie.bgr.de/fdsnws/...` (geraten) | 404 | Adresse falsch |
| RKI-Repositories auf GitHub (geratene Namen) | 404 | Namen nachsehen |
| Ladesäulenregister (geratene Dateiadresse) | 404 | Adresse auf der BNetzA-Seite nachsehen |
| Autobahn `webcam` (A7) | 200, leere Liste | Webcams vermutlich nicht mehr befüllt |

---

## D. Rangfolge: was als Nächstes bauen (Nutzen geteilt durch Aufwand)

1. **NINA/MoWaS-Warnungen** (A2): hoher Nutzen für alle, eine Function, ein Polygon-Layer. Vorher Lizenz und Darstellungspflichten klären.
2. **Hochwasserportal der Länder** (A8): ergänzt die vorhandenen Pegel um alle Landespegel samt Warnstufe; CC BY 4.0 steht in der Antwort; klein.
3. **Autobahn-Baustellen, Sperrungen, Meldungen** (A1): sichtbarer Live-Nutzen auf der Straßenkarte; klein bis mittel wegen Sammelabruf und Cache; Lizenz klären.
4. **Regionalstatistik-Paket** (B1, dazu B3 INKAR): Einkommen, Altersaufbau, Baulandpreise, Arztdichte als neue Kreis-Ebenen in der vorhandenen Struktur; klein je Ebene, schließt mehrere "fehlende Themen" aus der Projektplanung.
5. **Arbeitslosigkeit monatlich** (B2): aktuellste Kreisstatistik, mittlerer Aufwand wegen Excel.
6. **Niederschlagsradar und Gemeindewarnungen des DWD** (A5, A6): über WMS/WFS klein; macht die Karte "lebend".
7. **Ladesäulenregister und Windräder/PV aus dem Marktstammdatenregister** (A21, A22): Punkte für die Nahansicht und Kennzahl je Kreis; Ladesäulen klein, MaStR mittel.
8. **Hamburg: Bäume, StadtRad, Lärm, Bodenrichtwerte aus der Urban Data Platform** (A16): viele kleine Ebenen für den Stadtzwilling, Lizenz einheitlich DL-DE-BY-2.0.
9. **Zensus-Gitter 1 km, danach 100 m** (B4): größter inhaltlicher Gewinn (Werte unterhalb des Kreises), aber mittel bis groß; als PMTiles auf R2.
10. **Kraftstoffpreise in der Nähe** (A11): beliebter Alltagsnutzen, CC BY 4.0, klein; braucht einen Schlüssel als Secret.

Knapp dahinter: Strahlung (A9) und Erdbeben (A10) als kleine, schnell gebaute Live-Ebenen mit geringerem Alltagsnutzen; Hochwassergefahrenkarten (B9) und Lärm (B8) mit hohem Nutzen an der Adresse, aber ungeprüften Dienstadressen; Breitband (B6); Wahlergebnisse (B5); Pollen/UV (A3, A4) saisonal.

Zurückstellen: bundesweites GTFS-Realtime (Datenmenge, hvv-Regel), Mobilithek (Anmeldung, Formate), LoD2 und Hauskoordinaten bundesweit (Menge, 16 Lizenzen), Grundwasser (keine Bundesquelle), OpenSky (Nutzungsbedingungen).
