# Verkehrs-Bauprojekte: Datenquellen für Bahn- und Autobahnbau, Baustellen, Sperrungen

Stand: 9. Dezember 2026. Nur Recherche, keine Änderungen am Code. Ergänzt `quellen.md` (A1 Autobahn API, A14 Deutsche Bahn, A20 Mobilithek), wiederholt sie nicht.

## Lesehinweise

- **[A] heute selbst abgerufen**: am 9.12.2026 aus dieser Cloud-Sitzung mit `curl`, Status, Größe und Inhalt wie angegeben.
- **[S] nur Suchtreffer / Seitenauszug**: über Websuche oder Seitenabruf mit Zusammenfassung gelesen, nicht im Rohtext geprüft.
- **[V] Vorwissen**: aus Erinnerung, ungeprüft.
- **CORS**: geprüft mit `curl -H 'Origin: https://lagebild-dah.pages.dev'`. „kein Kopf“ heißt: kein `Access-Control-Allow-Origin` in der Antwort, Abruf im Browser also nur über eine eigene Function.
- **Lizenz**: wörtlich zitiert, wo sie steht. Wo keine steht, steht „keine gefunden“; das heißt nach Projektregel: nicht einbauen.
- Nicht erreichbar aus dieser Sitzung: `mobilithek.info:8443` (Verbindung zurückgesetzt), `overpass-api.de` (keine Antwort), `taginfo.geofabrik.de` (Verbindung abgebrochen). `www.govdata.de` antwortet ohne Browser-Kennung mit 403, mit `-A "Mozilla/5.0 ..."` mit 200.

## Kurzfassung

| Quelle | Inhalt | Geometrie | Lizenz | Anmeldung | Urteil |
|---|---|---|---|---|---|
| BMV, `map.bvwp-projekte.de` (WFS/WMS) | BVWP-2030-Projekte Straße, Schiene, Wasserstraße | ja, Linien und Punkte | CC BY 4.0 (auf bvwp-projekte.de und in der Mobilithek) | nein | sofort einbaubar; Planungsstand 2016/2018, kein Baufortschritt |
| Bayern, BAYSIS Bedarfsplan (WFS) | Bedarfsplan Bundesfernstraßen in Bayern, vier Dringlichkeiten | ja | CC BY 4.0 (in den Capabilities) | nein | sofort einbaubar, nur Bayern |
| DB InfraGO, Infrastrukturdaten (GeoPackage) | Streckennetz mit Merkmal `Bauzustand = im Bau` | ja | CC BY 4.0 (Mobilithek-Eintrag) | nein | sofort einbaubar; nur 70 Abschnitte „im Bau“, keine geplanten Strecken |
| BASt, „Arbeitsstellen auf deutschen Autobahnen“ (DATEX II) | Autobahn-Arbeitsstellen ab 4 Tagen, aktuell und geplant | nur ALERT-C/LCL und Stationierung, keine Koordinaten | CC BY 4.0 (Mobilithek-Eintrag) | nein (anonymer Abruf geht) | einbaubar mit Aufbereitung (110 MB, Verortung über LCL der BASt, CC BY 4.0) |
| Autobahn GmbH, `verkehr.autobahn.de` | Baustellen, Sperrungen, Meldungen | ja, Linien | **keine Lizenz gefunden** | nein | nicht einbauen, erst nachfragen |
| Autobahn GmbH, Mobilithek (AlD/AkD, DATEX II) | dieselben Baustellen aus MIA | ? | „eingeschränkte Nutzung, kostenfrei“, kein Lizenztext | ja, Freischaltung durch Anbieter | Anmeldung und Vertrag |
| DB BauInfoPortal | 273 Bauprojekte mit Phase, 145 mit Linie | ja | keine gefunden, „copyright DB InfraGO AG“ | nein | nicht einbauen, nachfragen |
| DB strecken.info | Baustellen der nächsten 12 Wochen, Störungen, Streckenruhen | ja (Karte) | Mobilithek: „NO_LICENSE“ | nein, aber keine dokumentierte Schnittstelle | nicht einbauen |
| Generalsanierung (Korridore, Zeiträume) | Liste und Zeitplan | nur als Linie des Gesamtprojekts im BauInfoPortal | keine | nein | nicht als offene Daten vorhanden |
| EBA Planfeststellung | Beschlüsse als PDF je Vorhaben | nein | keine Datenlizenz | nein | nicht als Daten vorhanden |
| Länder: BW, Berlin, Hamburg, Sachsen | Baustellen und Sperrungen | ja | DL-DE BY 2.0 (BW, BE, HH), CC BY 4.0 (SN) | nein | sofort einbaubar, je Land eigenes Format |
| Länder über Mobilithek-Broker (NRW, NI, TH, SH, HB, HE, MV, BB, RP, SL, ST, BY) | Arbeitsstellen DATEX II | meist ja | teils offen (dl-zero, CC BY, GeoNutzV), teils keine | ja, Abruf anonym verweigert (403) | Anmeldung nötig |
| OpenStreetMap / OpenFreeMap-Kacheln | Straßen im Bau (`*_construction`) | ja | ODbL 1.0 | nein | sofort einbaubar; geplante Strecken und Gleise im Bau nicht in den Kacheln |

---

## 1. Bundesverkehrswegeplan 2030 / Bedarfspläne

### 1.1 BMV: Projektlinienverläufe aus PRINS als WFS/WMS [A]

- **Herausgeber**: Bundesministerium für Verkehr (in den Capabilities noch „Bundesministerium für Digitales und Verkehr - Referat G11“).
- **Abrufe**:
  - `https://www.bvwp-projekte.de/` → 200, HTML, 8 kB (Einstieg PRINS, nennt den Dienst und die Lizenz).
  - `https://map.bvwp-projekte.de/ows?service=WFS&version=2.0.0&request=GetCapabilities` → 200, XML, 97 kB.
  - `https://map.bvwp-projekte.de/ows?service=WMS&version=1.3.0&request=GetCapabilities` → 200, XML, 232 kB.
  - `https://map.bvwp-projekte.de/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=bvwp:{Ebene}&outputFormat=application/json` → 200, GeoJSON, EPSG:4326.
- **Ebenen und Umfang** (alle heute vollständig geladen):

| Ebene | Objekte | Größe | Geometrie | Felder |
|---|---|---|---|---|
| `bvwp:netz_strasse_line` | 1.545 (360 Autobahn, 1.185 Bundesstraße) | 1,67 MB | MultiLineString, Median 16 Punkte | `projnr`, `dringlichk` (VB 677, WB 318, WB* 267, FD 159, VB-E 111, FD-E 13), `straßenkla`, `bundesland`, `name_von`, `name_nach`, `strnr_1_ku`, `bauziel` (z. B. `N 2`, `E 6`), `dossier` (bei 1.373 gefüllt) |
| `bvwp:netz_strasse_point` | 33 (Knotenpunkte) | 19 kB | Point | wie oben |
| `bvwp:netz_schiene_line` | 97 (1 ohne Geometrie) | 148 kB | MultiLineString, Median 33 Punkte | `project_number`, `title`, `dringlichkeit` (VB 50, FD 29, EPB 15, KB 3), `state`, `dossier` |
| `bvwp:netz_schiene_multipoint` | 18 (KV-Terminals u. a.) | 14 kB | MultiPoint | wie oben |
| `bvwp:netz_wasserstrasse_line` | 31 | 1,2 MB | MultiLineString | `title`, `dringlichkeit`, `bundeswasserstrasse` |
| `bvwp:netz_wasserstrasse_point` | 8 (Schleusen, Hebewerk) | 4 kB | MultiPoint | wie oben |

- **Beispiel Straße** (gekürzt): `{"projnr":"A003-G020-BY","dringlichk":"FD-E","straßenkla":"A","bundesland":"BY","name_von":"AK Biebelried (A 7)","name_nach":"AK Fürth/Erlangen (A 73)","strnr_1_ku":"A3","bauziel":"E 6"}`, Geometrie `MultiLineString [[11.004778,49.5559402,0],…]`.
- **Beispiel Schiene**: `{"project_number":"2-010-V07","dringlichkeit":"VB","title":"ABS/NBS Nürnberg - Erfurt (VDE 8.1)","dossier":"https://bvwp-projekte.de/schiene_2018/…"}`.
- **Lizenz**, wörtlich auf `https://www.bvwp-projekte.de/` (Abschnitt „Datenschnittstelle zu den Projektlinienverläufen“):
  > „Das BMV stellt über einen Web Map Service als auch Web Feature Service Projektlinienverläufe der Bedarfsplanvorhaben unter Anwendung der Creative Commons Lizenz CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/deed.de) digital bereit. Bitte beachten Sie, dass die hier zur Verfügung gestellten Projektlinienverläufe, welche den Aufstellungsverfahren des Bundesverkehrswegeplans (BVWP) 2030 zugrunde gelegt wurden, eine sehr frühe Planungsphase der einzelnen Bedarfsplanvorhaben abbilden. Die Linienführung bzw. die Trassierung der Projekte kann sich daher zu einem späteren Zeitpunkt in einer der Bundesverkehrswegeplanung nachgelagerten Planungsphasen (z.B. Raumordnungs- bzw. Planfeststellungsverfahren) ändern.“

  Bestätigt im Mobilithek-Eintrag „BVWP-2030-Projekte“ (`https://mobilithek.info/mdp-api/mdp-msa-metadata/v2/offers/833757743060762624`, 200, JSON): `"standardLicense":"http://dcat-ap.de/def/licenses/cc-by/4.0"`, `"rights":"…#LICENSE_FREE_USE_OPEN_DATA"`, `"sourceNote":"BMDV 2017"`, Schlagwort `HVD`. Ebenso im GovData-Eintrag `bvwp-2030-projekte` (Lizenz der Ressource `cc-by/4.0`). In den WMS-Capabilities: `<Fees>none</Fees>`, `<AccessConstraints>none</AccessConstraints>`.
- **Aktualität**: Planungsstand des BVWP. Die Startseite nennt „Stand: Kabinettsbeschluss vom 03.08.2016 und der darauf basierenden Ausbaugesetze vom 02.12.2016“; die Schienen-Dossiers liegen unter `schiene_2018`. Der Dienst kennt **kein Feld zum Umsetzungsstand** (geplant, im Bau, fertig). Projekte, die seit 2016 gebaut wurden, stehen weiter als Vorhaben darin.
- **Genauigkeit**: Straße als Trassenlinien; Schiene teils schematisch (das erste Objekt besteht aus geraden Verbindungen zwischen Knoten). Hinweis des BMV oben mit anzeigen.
- **CORS**: `Access-Control-Allow-Origin: *`. **Anmeldung**: nein.
- **Urteil**: sofort einbaubar als Ebene „Vorhaben des Bedarfsplans (Planungsstand 2016)“, mit Verweis auf das Dossier je Projekt. Nicht als „im Bau“ beschriften.

### 1.2 Bayern: Bedarfsplan für die Bundesfernstraßen (BAYSIS) [A]

- **Abruf**: `https://gisportal-stmb.bayern.de/server/services/WFS/BAYSIS_Bedarfsplan/MapServer/WFSServer?service=WFS&request=GetCapabilities` → 200, XML, 19 kB. `…&request=GetFeature&typeNames=BAYSIS_Bedarfsplan:bedarfsplan_vordringlicher_bedarf&count=2&outputFormat=GEOJSON` → 200, GeoJSON (MultiLineString, EPSG:4326, dicht gestützt).
- **Ebenen**: `bedarfsplan_fest_disponiert`, `bedarfsplan_vordringlicher_bedarf`, `bedarfsplan_weiterer_bedarf_planungsrecht`, `bedarfsplan_weiterer_bedarf`.
- **Lizenz**, wörtlich in den Capabilities (`AccessConstraints`): „Creative Commons Namensnennung 4.0 Lizenz. Die Namensnennung der Bayerischen Straßenbauverwaltung als Rechteinhaberin hat in folgender Weise zu erfolgen: Datenquelle: Bayerische Straßenbauverwaltung - BAYSIS (https://www.baysis.bayern.de)“.
- **Aktualität**: Mobilithek-Eintrag zuletzt geändert 12.02.2026; inhaltlich „Bedarfsplan 2016“. **CORS**: kein Kopf. **Anmeldung**: nein.
- **Urteil**: einbaubar, aber nur Bayern und inhaltlich deckungsgleich mit 1.1. Ob die Linien genauer oder aktueller als beim BMV sind, wurde nicht verglichen.

### 1.3 GovData, BKG, DEGES, Autobahn GmbH [A]

- **GovData** (`https://www.govdata.de/ckan/api/3/action/package_search?q=…`, 200, JSON, `Access-Control-Allow-Origin: *`):
  - `q=bundesverkehrswegeplan` → 6 Treffer: der BMV-Dienst aus 1.1, die vier bayerischen Bedarfsplan-Ebenen aus 1.2, ein Werkzeug der BAW.
  - `q=bedarfsplan+schiene`, `q=generalsanierung`, `q=planfeststellung+eisenbahn`, `q=streckensperrung` → je 0 Treffer.
  - `q=DEGES` → 3 Treffer, keiner mit Projektdaten der DEGES (Hamburg „Verlegung Wilhelmsburger Reichsstraße“, DL-DE BY 2.0).
- **BKG** (`https://gdz.bkg.bund.de/index.php/default/open-data.html`, 200): in der Open-Data-Liste keine Bedarfsplan- oder Bauprojektdaten gefunden, nur topographische Produkte mit Verkehrsnetz im Bestand.
- **DEGES** (`https://www.deges.de/projekte/`, 200, HTML 211 kB): Projektliste mit Filter „In Planung / In Bau / In Betrieb / In Bauvorbereitung“ und Kartenansicht, nur als Webseite. Keine Datei, kein Dienst, keine Lizenzangabe gefunden.
- **Autobahn GmbH** (`https://www.autobahn.de/planen-bauen/projektuebersicht`, 200, HTML 205 kB): Projektübersicht mit in die Seite eingebetteten Kartendaten (ArcGIS), keine Datei, kein dokumentierter Dienst, keine Lizenzangabe; Fußzeile „© 2026 Die Autobahn GmbH des Bundes“ [S].
- **Urteil**: Für Neubau und Ausbau von Autobahnen gibt es außer 1.1 und 1.2 keine offenen Geometrien mit Baufortschritt.

---

## 2. Bahn

### 2.1 DB InfraGO: Infrastrukturdaten (GeoPackage, CSV) [A]

- **Abruf**: `https://mobilithek.info/mdp-api/files/aux/922109165921083392/Infrastrukturdaten.gpkg.zip` → 200, 22,4 MB (entpackt `Modul 1.gpkg`, 65 MB); `…/Infrastrukturdaten.csv.zip` → 200, 34,0 MB. Metadaten: `https://mobilithek.info/mdp-api/mdp-msa-metadata/v2/offers/922109165921083392`.
- **Inhalt** (EPSG:25832): `M1 Streckennetz` (34.942 Abschnitte, 49.031 km), `M1 Betriebsstellen` (10.737), `M1 Bahnübergänge` (14.928), `M1 Eisenbahnbrücken` (36.536), `M1 Tunnel` (750), `M1 OE Grenzen` (208).
- **Für Bauprojekte nutzbar**: Feld `Bauzustand`. Werte: „im Bau“ 70 Abschnitte, zusammen rund 156 km (Summe des Feldes `Länge`); sonst „Merkmal ist im Streckenabschnitt nicht enthalten“ (34.385) und zwei Lücken-Kennzeichen. Die größten: Strecke 4813 Stuttgart-Feuerbach – Ulm Hbf (45,6 km), 4280 Abzw Bashaide – Weil am Rhein (26,6 km), 2279 Oberhausen – Emmerich Gr. (14,2 km), 2695 Troisdorf – Bonn-Oberkassel (12,9 km), mehrere Stuttgarter Strecken, 3677 Wolfgang – Gelnhausen (4,1 km).
- **Beispiel**: `Streckennummer 4813, Streckenkurzname "Stuttgart-Feuerbach - Ulm Hbf", Bauzustand "im Bau", Bundesland "Baden-Württemberg"`.
- **Lizenz** (Mobilithek-Eintrag): `"standardLicense":"http://dcat-ap.de/def/licenses/cc-by/4.0"`, `"rights":"…#LICENSE_FREE_USE_OPEN_DATA"`, `"sourceNote":"DB InfraGO"`. In der Datei selbst steht keine Lizenz.
- **Aktualität**: Beschreibung „Datenstand: November 2026“, halbjährlich; Datei vom 3.12.2026. **CORS**: kein Kopf. **Anmeldung**: nein (`providerApprovalRequired: false`).
- **Grenzen**: nur Strecken im Bau, die schon als Streckennummer geführt werden. Geplante Strecken und Bauzeiträume fehlen. Was „im Bau“ genau heißt (Neubau oder auch Umbau im Bestand), ist in der Beschreibung nicht erklärt.
- **Urteil**: sofort einbaubar als „Bahnstrecken im Bau laut DB InfraGO“; Aufbereitung zu GeoJSON nötig (Umprojektion).

### 2.2 DB InfraGO: INSPIRE-WMS Streckennetz [A]

- `https://geoviewer.deutschebahn.com/geoviewer-geoserver/DBInspire/ows?service=wms&version=1.3.0&request=GetCapabilities` → 200, XML 23 kB, CORS `*`. Ebenen nur Bestand (Strecken nach Verkehrsart, Bahnübergänge, Kilometermarken, Bahnhöfe). Kein Bau-Bezug.
- Lizenz laut Mobilithek-Eintrag CC BY 4.0; in den Capabilities steht dagegen `AccessConstraints`: „Authorisierte Zugriff der DB InfraGO“. Widersprüchlich, für dieses Thema ohnehin nicht nötig.

### 2.3 DB BauInfoPortal (`bauprojekte.deutschebahn.com`) [A]

- **Abruf**: `https://bauprojekte.deutschebahn.com/getProjectsList` → 200, JSON, 4,6 MB. `https://bauprojekte.deutschebahn.com/project/korridorsanierung-hochleistungsnetz` → 200, JSON, 1,95 MB. Beides sind die internen Adressen der Web-Anwendung, nicht dokumentiert.
- **Inhalt**: 273 Projekte. Phase: 116 Planungsphase, 95 Bauphase, 53 gemischt, dazu 6 Gesamtprojekte und 3 „gebündelte Bauarbeiten“. 145 mit Linie (`polyline`, Koordinatenfolge Breite/Länge), alle mit Punkt (`lat`, `lng`), `projecttime` als Freitext („2024 – 2027“, „in Baustufen“).
- **Beispiel**: `{"id":15873,"url":"/p/stadtallendorf-estw","projecttime":"2025 – 2028","shorttitle":"Stadtallendorf ESTW","icon_title":"Projekt in der Bauphase","is_route":1,"lat":50.8248,"lng":9.0158,"polyline":"[[[50.9112,9.1889],…"}`.
- **Lizenz**: keine gefunden. Im Seitenkopf `<meta content="2024 DB InfraGO AG" name="copyright">`. Nicht in der Mobilithek, nicht auf GovData gefunden.
- **CORS**: kein Kopf. **Anmeldung**: nein.
- **Urteil**: inhaltlich die beste Quelle für Bahnbauprojekte (Phase, Zeitraum, Linie), aber ohne Lizenz. Nicht einbauen; Nachfrage bei DB InfraGO (Kontakt im Projekt Korridorsanierung: korridorsanierung@deutschebahn.com; allgemeiner Kontakt des Portals nicht geprüft). Verlinken auf die Projektseite ist ohne Lizenz möglich.

### 2.4 strecken.info (Baustellen, Störungen, Streckenruhen) [A]

- **Abruf**: `https://strecken-info.de/` → 200 (Web-Anwendung). `GET https://strecken-info.de/api/texte` → 200, JSON 31 kB (Seitentexte). `POST https://strecken-info.de/api/stoerungen` mit `{}` → 400 `{"message":"Fehlender Wert für Element 'revision'"…}`. Im Programmcode weitere Adressen: `api/baustellen`, `api/streckenruhen`, `api/einschraenkungen/filter`, `api/websocket` (liefert die Revisionsnummer). Keine öffentliche Beschreibung der Schnittstelle gefunden.
- **Inhalt** laut Mobilithek-Eintrag „Strecken.info“ (`…/offers/619134438921371648`): „Baustellen im Streckennetz der Deutschen Bahn (innerhalb der nächsten 12 Wochen), Störungen und Streckenruhen“.
- **Lizenz**: im Mobilithek-Eintrag `"rights":"…#NO_LICENSE"`, keine Standardlizenz. Im Haftungstext der Seite: „Die DB InfraGO AG übernimmt keine Gewähr für Qualität und Richtigkeit der bereitgestellten Informationen. […] Es gelten die Infrastrukturnutzungsbedingungen der DB InfraGO AG INB 2026.“ Kein Satz zur Weiterverwendung.
- **CORS**: nur `https://strecken-info.de`. **Anmeldung**: Grundfunktionen ohne; Zusatzdienst DB LiveMaps kostenpflichtig.
- **Urteil**: nicht einbauen (keine Lizenz, keine dokumentierte Schnittstelle).

### 2.5 Generalsanierung der Hochleistungskorridore

- **Als Daten**: nichts gefunden. Mobilithek-Suche „Generalsanierung“, „Korridorsanierung“ → 0 Treffer [A]; GovData `q=generalsanierung` → 0 Treffer [A].
- **Im BauInfoPortal** [A]: ein Gesamtprojekt „Korridorsanierung“ (`projecttime: "in Baustufen"`, gemischte Phase) mit einer Linie für das ganze Netz (1,8 MB), dazu zwei Einzelprojekte „Ostkorridor Nord“. Zeiträume je Korridor stehen dort nicht als Feld, nur im Fließtext. Lizenz wie 2.3: keine.
- **Liste und Zeitplan** [S, nicht im Original nachgelesen]: Pressemitteilungen von DB und BMV 2026 nennen eine überarbeitete Reihung bis 2036, u. a. 2027 Lehrte–Berlin (läuft seit Oktober 2026), Rosenheim–Salzburg, Fulda–Hanau; 2028 Köln–Koblenz, München–Rosenheim (1. Etappe), Hagen–Unna–Hamm, Lübeck–Hamburg. Ältere Listen (2023/2024) weichen ab. Diese Angaben stammen aus Suchtreffern und sind vor jeder Verwendung an der Quelle zu prüfen (`deutschebahn.com/de/presse`, `bmv.de`).
- **Urteil**: gibt es nicht als offene Daten. Eine eigene, von Hand gepflegte Liste aus Pressemitteilungen wäre möglich (Fakten sind nicht geschützt), bräuchte aber je Zeile Quelle und Stand und Geometrien aus 2.1 (Streckennummern). Aufwand und Pflege liegen dann beim Projekt.

### 2.6 DB Open-Data-Portal und DB API Marketplace

- `https://data.deutschebahn.com/` → 200 [A]. Kein Datenkatalog mehr. Wörtlich: „ab dem 10.03.2024 wird dieses Open Data Portal umgezogen. Offene Daten der DB werden zukünftig in der Mobilithek, auf GovData und auf Opendata-ÖPNV zur Verfügung gestellt. APIs der DB sind weiterhin im DB API Marketplace zu finden.“
- `https://developers.deutschebahn.com/db-api-marketplace/apis/product` → 200 [S, Seite 1 von 2 ausgewertet]: u. a. Timetables, StaDa, FaSta, „ISR Data Service“, „RIS::Disruptions (DB Transporteure)“, RIS::Journeys. **Keine API für Baustellen, Bauprojekte oder Streckensperrungen** auf Seite 1; Seite 2 nicht gesehen. RIS::Disruptions betrifft Störungsmeldungen der Verkehrsunternehmen, nicht Bauplanung; Zugang mit Anmeldung und Schlüssel, Bedingungen nicht geprüft.
- **Infrastrukturregister**: `https://geovdbn.deutschebahn.com/isr` → 200 [A], Karten-Anwendung („DB MapCloud“). Bestand der Infrastruktur, kein Bau-Bezug geprüft; Datenzugang über „ISR Data Service“ im Marketplace (Anmeldung).
- Mobilithek, Anbieter Deutsche Bahn AG / DB InfraGO zum Thema: nur die Einträge aus 2.1, 2.2, 2.4 und „Kartenmaterial der DB InfraGO“ (PDF-Kartenkatalog, `OTHER_CONTRACTUAL_ARRANGEMENT`).

### 2.7 Eisenbahn-Bundesamt

- **Geodienste** [A]: `https://geoinformation.eisenbahn-bundesamt.de/wfs/eba/services/wfs?service=WFS&request=GetCapabilities` → 200, XML 64 kB. 14 Ebenen: Lärmkartierung (Isophonen, Verkehrsweg, Schallschutzwand, Statistik), „Beeinträchtigung Flut 2021“, „Rangier und Umschlagbahnhof“. Lizenz laut Mobilithek-Eintrag: „Datenlizenz Deutschland – Namensnennung – Version 2.0 […] Quellenvermerk: © Eisenbahn-Bundesamt“. **Keine Ebene zu Planfeststellung oder Bauvorhaben.**
- **Planfeststellungsverfahren** [S]: Beschlüsse und Bekanntmachungen erscheinen als einzelne PDF je Vorhaben auf `https://beteiligung.bund.de/` (Startseite heute 200 abgerufen [A]; dort keine Schnittstelle und kein Datenexport gefunden). Mobilithek-Suche „Planfeststellung“ → 4 Treffer, keiner vom EBA; GovData → 0.
- **Urteil**: nicht als Daten vorhanden.

---

## 3. Autobahn: Baustellen und Sperrungen

### 3.1 `verkehr.autobahn.de` (Schnittstelle der Autobahn App): Lizenzlage [A]

- **Abrufe heute**: `https://verkehr.autobahn.de/o/autobahn/` → 200, JSON 667 B. `…/A7/services/roadworks` → 200, JSON 458 kB, 177 Einträge (86 `ROADWORKS`, 91 `SHORT_TERM_ROADWORKS`), **alle mit `geometry` (LineString)**, spätester Beginn 17.12.2026. `…/A1/services/closure` → 200, 20 kB.
- **Beispiel** (gekürzt): `{"identifier":"2026-050729--vi-bs…","isBlocked":"false","future":false,"extent":"47.5592,10.6566,47.5764,10.6620","display_type":"SHORT_TERM_ROADWORKS","title":"A7 | Grenztunnel Füssen - Reinertshofertunnel","subtitle":" Füssen/Reutte -> Ulm","description":["Die Baustelle ist zu folgenden Zeiträumen gültig:","09.12.26 von 19:00 bis 23:00 Uhr","…","Länge: 1.95 km | Maximale Durchfahrtsbreite: 3.5 m","…"],"geometry":{"type":"LineString","coordinates":[[10.6566,47.5592],…]}}`.
- **CORS**: `Access-Control-Allow-Origin: *`. **Anmeldung**: nein.
- **Lizenz: keine gefunden.** Geprüft:
  - In der Antwort der Schnittstelle: kein Lizenzfeld.
  - `https://autobahn.api.bund.dev/` → 200 [A/S]: nur die OpenAPI-Darstellung, kein Lizenz- oder Nutzungshinweis.
  - `https://raw.githubusercontent.com/bundesAPI/autobahn-api/main/openapi.yaml` → 200, 23 kB [A]: `info` enthält `contact` (Die Autobahn GmbH des Bundes, kontakt@autobahn.de) und `x-office: Bundesministerium für Digitales und Verkehr`, **kein `license`, kein `termsOfService`**. Die README beschreibt das Ganze als von Dritten gefundene Schnittstelle der App („Das BMVI hat eine völlig nutzlose App gebaut […] es gibt jetzt nämlich eine offene API“). bund.dev ist ein Gemeinschaftsprojekt, keine amtliche Veröffentlichung.
  - `https://www.autobahn.de/impressum` [S]: keine Passage zu Nutzungsrechten oder Weiterverwendung, nur „© 2026 Die Autobahn GmbH des Bundes“. `https://www.autobahn.de/nutzungsbedingungen` → 404 [A].
  - Mobilithek-Eintrag „Die Autobahn App“ (`…/offers/573189053963235328`, 200 [A]), gespiegelt auf GovData (`die-autobahn-appa6b1c`): `"standardLicense":"http://dcat-ap.de/def/licenses/geonutz/20130319"` (GeoNutzV), `"rights":"…#LICENSE_FREE_USE_OPEN_DATA"`. Die Nutzungsbedingung im selben Eintrag bezieht sich aber auf die App, wörtlich: „Die App wird Nutzerinnen und -nutzern kosten- und werbefrei zur Verfügung gestellt. Es wird das einfache, nicht ausschließliche und nicht übertragbare Recht zur Nutzung der App eingeräumt. Weitere Nutzungsbedingungen ergeben sich aus den AGBs der App selbst sowie den App-Store-Betreibern.“ Die verlinkten Ressourcen sind die App-Stores, die App-Seite und ein alter MDM-Verweis, **nicht** `verkehr.autobahn.de`.
- **Bewertung**: Der einzige amtliche Lizenzhinweis (GeoNutzV) hängt an einem Eintrag, der die App beschreibt und dessen Bedingung ein „nicht übertragbares Recht zur Nutzung der App“ nennt. Daraus lässt sich keine klare Lizenz für die Schnittstellendaten ableiten. Nach Projektregel: **nicht einbauen**, bei der Autobahn GmbH nachfragen (kontakt@autobahn.de), ob die Daten von `verkehr.autobahn.de` unter GeoNutzV oder einer anderen offenen Lizenz stehen.
- Die in der bund.dev-README genannten Geodienste: `https://verkehr.autobahn.de/geoserver/vipnrw/wms?service=WFS&request=GetCapabilities` → 404 [A]. `https://www.verkehr.nrw/geoserver/vipnrw/wms?service=WFS&request=GetCapabilities` → 200, siehe 4.

### 3.2 Dieselben Inhalte in der Mobilithek, Anbieter Autobahn GmbH [A]

Metadaten je Angebot unter `https://mobilithek.info/mdp-api/mdp-msa-metadata/v2/offers/{id}` (200, JSON, ohne Anmeldung).

| Angebot (id) | Inhalt | `rights` | Lizenz | Freischaltung | anonymer Abruf |
|---|---|---|---|---|---|
| Arbeitsstellen längerer Dauer (AlD) auf BAB – aktuelle und in den nächsten 14 Tagen beginnende (641228542228467712) | Quelle MIA; laut Beschreibung derselbe Datensatz wie die Baustellenkarte auf autobahn.de | `LICENSE_RESTRICTED_USE_FREE_OF_CHARGE` | keine Standardlizenz, kein Lizenztext | `providerApprovalRequired: true` | 403 |
| AlD – aktuelle und geplante (641232859568148480) | Planungsdaten | wie oben | keine | wörtlich: „Für dieses Datenangebot werden nur Organisationen freigeschaltet, welche ein berechtigtes Interesse an einer Koordinierung von Straßenbaustellen haben“ | 403 |
| Arbeitsstellen kürzerer Dauer (AkD) – Planungsdaten (641235133820284928) | Tagesbaustellen | wie oben | keine | ja | 403 |
| Verkehrsmeldungen mit Verlustzeiten und Sperrungen auf BAB (110000000003091005) | Sperrungen, automatisch erzeugte Meldungen | wie oben | eigenes Dokument (PDF) | ja | Zeitüberschreitung |

Alle DATEX II (XML), Takt 15 Minuten bzw. 1 Minute. **Urteil**: Anmeldung in der Mobilithek, Abonnement, Freischaltung durch die Autobahn GmbH; die Nutzungsbedingungen bekommt man erst im Vertrag zu sehen. Eine offene Lizenz ist bei keinem dieser Angebote ausgewiesen.

### 3.3 BASt: „Arbeitsstellen auf deutschen Autobahnen“ (offen, ohne Anmeldung) [A]

- **Abruf**: `https://mobilithek.info/mdp-api/mdp-conn-server/v1/publication/608447464874934272/file/noauth` → 200, XML (DATEX II v2, Erweiterung „Baustellen“ 04-00-00), **110,8 MB** unkomprimiert, Dateiname `608447464874934272-2026-12-08T20:02:26.xml`, `publicationTime` 2026-12-08T21:00:46+01:00.
- **Inhalt**: 465 `situation`, 20.073 `situationRecord` (7.321 MaintenanceWorks, 6.917 RoadOrCarriagewayOrLaneManagement, 5.835 ConstructionWorks). Zeiträume von 2016 bis 2034; 4.804 Zeitangaben enden am oder nach dem 9.12.2026. Enthält auch Planungen (Beispiel unten beginnt April 2027). Felder: Name der Maßnahme, Art, Zeitraum, Fahrstreifen, Restbreite, Geschwindigkeit, Länge.
- **Beispiel** (gekürzt): `situation id="DE-MIA#2023-004593#1"`, `MaintenanceWorks`, `overallStartTime 2027-04-05T19:00+02:00`, `overallEndTime 2027-04-26T19:00+02:00`, Kommentar „A31 - Sanierung der Fahrbahn zw. AS Emsbüren und AS Wietmarschen - AlD 4593 - PLANUNG - BA4 - Phase 4.4 - 3 plus 0 - km 105,35 bis km 101,38“, `roadMaintenanceType resurfacingWork`, `lengthAffected 3970`, `mainSpeedLimit 80`.
- **Geometrie**: **keine Koordinaten** in der Datei (0 `latitude`-Elemente). Verortung über ALERT-C (`specificLocation 10992`, Tabelle 1, Version 22.0, mit Versatz in Metern) und über Stationierung im BISStra-Netz. Für die Karte braucht man die Location Code List.
- **Location Code List** [A]: `https://www.bast.de/DE/Themen/Digitales/HF_1/Massnahmen/LCL/location-code-list.html` → 200. Dort: „Location Code List.zip (zip, 12MB […])“, letzte Version LCL22.0 (Anfang 2023), „Lizenz und Nutzungshinweise Creative Commons Namensnennung – 4.0 International (CC BY 4.0)“. Die ZIP-Datei selbst wurde nicht geladen; dass sie Koordinaten je Location-Code enthält, ist [V].
- **Lizenz** (Mobilithek-Eintrag): `"standardLicense":"http://dcat-ap.de/def/licenses/cc-by/4.0"`, `"rights":"…#LICENSE_FREE_USE_OPEN_DATA"`. Beschreibung wörtlich: „Die Publikation beinhaltet Informationen zu Arbeitsstellen auf den deutschen Bundesautobahnen. Dies betrifft aktuelle Arbeitsstellen mit einer Dauer von mind. 4 Tage (meldepflichtig). Die Datenbereitstellung erfolgt durch das Verkehrsanalysesystem, welches von der Bundesanstalt für Straßen- und Verkehrswesen im Auftrag des BMV betrieben wird. Die Dateneingabe im Verkehrsanalysesystem erfolgt durch die Autobahn GmbH des Bundes.“
- **Aktualität**: zweimal täglich. **CORS**: kein Kopf. **Anmeldung**: nein; der Eintrag nennt zwar `providerApprovalRequired: true`, der anonyme Abruf wurde aber heute ausgeliefert (`providerApprovalAnonymousAccessRequired: true`; die genaue Bedeutung dieses Feldes ist nicht dokumentiert gefunden).
- **Urteil**: die einzige bundesweite Autobahn-Baustellenquelle mit klarer offener Lizenz und ohne Anmeldung. Aufwand mittel bis groß: 110 MB XML sprengen eine Pages Function; nötig ist eine Aufbereitung außerhalb (Skript oder Worker mit Cron, Ergebnis als GeoJSON nach R2 oder ins Repo), dazu die Umrechnung ALERT-C → Koordinate über die LCL (Punkt plus Versatz entlang der Strecke, Linien aus OSM oder BISStra). Tagesbaustellen unter 4 Tagen und kurzfristige Sperrungen fehlen.

### 3.4 Mobilithek: Was geht ohne Vertrag? [A]

Empirisch geprüft, eine amtliche Beschreibung des anonymen Zugangs wurde nicht gefunden [S]:

- **Katalog und Metadaten**: offen. Suche `POST https://mobilithek.info/mdp-api/mdp-msa-metadata/v2/offers/search` mit `{"searchString":"Baustellen","page":0,"size":2000}` → 200 (128 Treffer); Einzeleintrag `GET …/v2/offers/{id}` → 200. Kein CORS-Kopf.
- **Angebote mit eigener Adresse des Anbieters** (`mdpBrokering: false`, `accessUrl` im Eintrag): direkt beim Anbieter abrufbar, z. B. BMV-WFS (1.1), Baden-Württemberg, Berlin, Hamburg, Sachsen (4).
- **In der Mobilithek abgelegte Dateien**: `https://mobilithek.info/mdp-api/files/aux/{id}/{Dateiname}` → 200 ohne Anmeldung (DB-Infrastrukturdaten, 2.1).
- **Über die Mobilithek vermittelte Angebote** (`mdpBrokering: true`): `https://mobilithek.info/mdp-api/mdp-conn-server/v1/publication/{id}/file/noauth`. Von 74 geprüften Angeboten zu Baustellen/Autobahn lieferten **3 Daten** (BASt Arbeitsstellen; Kreis Unna; Stadt Rüsselsheim), 65 antworteten 403 `{"message":"Access to this resource is forbidden"}`, 6 liefen in die Zeitgrenze. Auch Angebote mit offener Lizenz (NRW dl-zero, Niedersachsen dl-zero, Thüringen GeoNutzV, Sachsen CC BY, Schleswig-Holstein CC BY, Bremen DL-DE BY) verweigern den anonymen Abruf; dafür braucht es Konto, Abonnement und meist ein Maschinenzertifikat (Abruf über Port 8443, von hier nicht erreichbar).
- Von 914 Angeboten in den Suchen zu Baustellen, Autobahn, Bahn, Schiene: 756 `LICENSE_FREE_USE_OPEN_DATA`, 76 `NO_LICENSE`, 72 `LICENSE_RESTRICTED_USE_FREE_OF_CHARGE`, 8 `OTHER_CONTRACTUAL_ARRANGEMENT`, 2 kostenpflichtig. „Open Data“ im Katalog heißt also nicht „ohne Anmeldung abrufbar“.

---

## 4. Baustellen der Länder (Bundes-, Landes-, Kreisstraßen), kurz

Direkt abrufbar, Lizenz ausgewiesen [A]:

| Land | Abruf | Status, Format, Größe | Inhalt | Lizenz (Fundstelle) | CORS |
|---|---|---|---|---|---|
| Baden-Württemberg (MobiData BW) | `https://api.mobidata-bw.de/datasets/traffic/roadworks/roadworks_geojson.json` | 200, GeoJSON, 743 kB, Stand 9.12.2026 08:20 | 748 Objekte (470 `CONSTRUCTION`, 278 `ROAD_CLOSED`), 746 Linien; Bundes-, Landes-, Kreis-, Gemeindestraßen; Zeiträume bis 2031. Autobahnen laut Beschreibung enthalten, in dieser Datei aber kein Straßenname mit „A“ | DL-DE BY 2.0 (Mobilithek-Eintrag -5342395678156131804: `dl-by-de/2.0`) | `*` |
| Berlin (VIZ) | `https://api.viz.berlin.de/daten/baustellen_sperrungen_viz.json` | 200, GeoJSON, 551 kB, Stand 9.12.2026 08:05 | 258 Objekte, Punkt plus Linie, `subtype` (Sperrung, Baustelle), `validity.from/to` | DL-DE BY 2.0 (Mobilithek-Eintrag -1932860367105391879) | `*` |
| Hamburg (BVM, „Bauweiser“) | `https://geodienste.hamburg.de/hh_wfs_baustellen?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&typename=de.hh.up:baustelle&outputFormat=application/geo%2Bjson` | 200, GeoJSON (EPSG:25832), Punkte | `titel`, `organisation` (z. B. DEGES), `anlass`, `umfang`, `baubeginn`, `bauende` | Capabilities, `Fees`: „Datenlizenz Deutschland Namensnennung 2.0, Quellenvermerk: Freie und Hansestadt Hamburg, Behörde für Verkehr und Mobilitätswende“ | `*` |
| Sachsen (SPERRINFOSYS) | `https://geodienste.sachsen.de/wms_list_baustellen/guest?REQUEST=GetCapabilities&SERVICE=WMS&VERSION=1.3.0` | 200, WMS (nur Bild), Ebenen `sperrungen`, `umleitungen` | tagesaktuelle und künftige Sperrungen | Capabilities: „Der Dienst kann gemäß den Nutzungsbestimmungen von Creatice Commons Lizenz - Namensnennung 4.0 International […] unter Angabe des Quellenvermerks: "Baustelleninformationssystem Sachsen" genutzt werden.“ | `*` |
| Schleswig-Holstein (LBV.SH) | `https://dienste.gdi-sh.de/WFS_SH_Baustelleninformationen?Service=WFS&Version=2.0.0&Request=GetCapabilities` | 200, WFS (nur GML, kein JSON) | Ebenen u. a. `Baustellen_SH`, `Baustellen_Autobahn` (114 Objekte), `Baustellen_Niedersachsen`, `Baustellen_MV`, `Baustellen_FHH`, `Umleitungsstrecken` | CC BY 4.0 laut Mobilithek-Eintrag -9187129897849630912; in den Capabilities selbst keine Angabe. Beschreibung: „Ableitung des Datensatz aus DATEX II-Publikationen aus der Mobilithek“ | spiegelt den Origin |

- **Hinweis Schleswig-Holstein**: Die Ebene `Baustellen_Autobahn` gibt Daten der Autobahn GmbH unter der CC-BY-Angabe des LBV.SH weiter. Ob das LBV.SH dazu berechtigt ist, ist nicht geklärt; als Lizenzgrundlage für Autobahndaten nicht belastbar.
- **Nordrhein-Westfalen (Verkehr.NRW)**: `https://www.verkehr.nrw/geoserver/vipnrw/wms?service=WFS&request=GetCapabilities` → 200 [A], GeoJSON möglich, u. a. `traffic_roadworks_lines`, `traffic_roadworks_interstate_feature` (2.441 Objekte bundesweit, Kennung `ROADWORKS__mobilithek.viz__…`), `planed_traffic_roadworks_lines`. `Fees`: „NONE“, `AccessConstraints`: „NONE“, Anbieter-Feld unausgefüllt („The Ancient Geographers“). **Keine Lizenz**, erkennbar der interne Dienst des Portals. Die lizenzierten NRW-Angebote (LVZ.NRW Arbeitsstellen, dl-zero 2.0; NRW.Mobidrom gebündelt, CC BY-SA) gibt es nur über den Mobilithek-Broker mit Anmeldung (403 anonym).
- **Bayern (BayernInfo)**: „Baustellenmeldungen in Bayern“ nur über die Mobilithek (`…/offers/110000000002507001`, `LICENSE_RESTRICTED_USE_FREE_OF_CHARGE`, 403 anonym). Frei ladbar ist nur die Referenzdatei (`https://www.bayerninfo.de/fileadmin/BayernInfo/Ueber_BayernInfo/Datenangebot/Referenzdatei_Baustellen.zip`, 200, 2,1 MB; laut GovData `cc-zero`), ein Beispiel, keine laufenden Daten.
- **Niedersachsen, Thüringen, Bremen, Hessen, Mecklenburg-Vorpommern, Brandenburg, Rheinland-Pfalz, Saarland, Sachsen-Anhalt**: nur über den Mobilithek-Broker, anonym 403 (Liste in 3.4). Lizenzen laut Katalog: NI dl-zero 2.0, TH GeoNutzV, HB DL-DE BY 2.0; HE, MV, BB „eingeschränkte Nutzung“; RP, ST, SL ohne Lizenz.
- **Brandenburg (seit 12. Dezember 2026 eingebaut)**: OGC-API `https://ogc-api.geobasis-bb.de/datasets/baustelleninfo/collections/baustelleninfo/items?f=json&limit=2000`, dl-de/by-2-0, „© Landesbetrieb Straßenwesen Brandenburg“, nur Bundes-, Landes- und Kreisstraßen.
- **Geprüft am 11./12. Dezember 2026, nicht eingebaut**: Mecklenburg-Vorpommern (Straßenbaustellen ohne offene Lizenz gefunden); Osnabrück (Bedingung „Lesen für Infozwecke“, keine offene Lizenz); Landkreis Lüneburg (nur Webanwendung, kein Dienst); Schwerin (dl-de/by-2-0, WFS `geoportal.kreis-lup.de/ows/masterportal/baustellen-sn`, nur GML, mit `SRSNAME=EPSG:4326` in der Reihenfolge Breite, Länge; nur drei Einträge, deshalb zurückgestellt); Landkreis Rostock (Straßensperrungen laut Katalog CC0, Abrufadresse nicht gefunden).
- **Urteil**: Ein bundesweites, offenes Bild der Baustellen auf Bundes- und Landesstraßen gibt es nicht ohne Mobilithek-Konto. Ohne Anmeldung gehen heute BW, Berlin, Hamburg, Sachsen (nur als Bild) und mit Vorbehalt Schleswig-Holstein. Für die erste Stadt Hamburg ist der WFS der BVM die passende Quelle.

---

## 5. OpenStreetMap als Ausweichquelle

### 5.1 Tagging [S: OSM-Wiki über Suchtreffer; Zahlen A]

- **Im Bau**: `highway=construction` + `construction=motorway|trunk|primary|…` (Zielklasse); `railway=construction` + `construction=rail|light_rail|subway|tram`. Erwartete Eröffnung, wenn bekannt: `opening_date=*`.
- **Geplant**: `highway=proposed` + `proposed=*`, `railway=proposed` + `proposed=*`. Das Wiki warnt laut Suchtreffer, das Erfassen geplanter Objekte sei umstritten und nur für konkrete Planungen gedacht; die Abdeckung ist entsprechend lückenhaft und uneinheitlich.
- **Alternative Schreibweise**: Lifecycle-Präfix (`construction:highway=motorway`, `proposed:railway=rail`). Wer auswertet, muss beide Schreibweisen abfragen.
- **Mengen weltweit** (taginfo, `https://taginfo.openstreetmap.org/api/4/tag/stats?key=…&value=…`, 200, Stand 8.12.2026): `highway=construction` 446.562 Wege, `highway=proposed` 161.359, `railway=construction` 42.761, `railway=proposed` 19.972. Zahlen für Deutschland konnten nicht ermittelt werden (Overpass und taginfo.geofabrik.de von hier nicht erreichbar).
- OSM kennt **keinen Zeitraum und keinen Projektbezug** (kein Bauherr, kein Bedarfsplan-Kennzeichen), nur „ist im Bau“. Baustellen im Bestand (Fahrbahnerneuerung, Sperrung) sind in OSM in der Regel nicht erfasst.

### 5.2 Was davon in den Kacheln der Seite steckt (OpenMapTiles-Schema, OpenFreeMap) [A]

- **Schema**: `https://raw.githubusercontent.com/openmaptiles/openmaptiles/master/layers/transportation/transportation.yaml` → 200, 9 kB. Ebene `transportation`, Feld `class` mit den Werten `motorway_construction`, `trunk_construction`, `primary_construction`, `secondary_construction`, `tertiary_construction`, `minor_construction`, `path_construction`, `service_construction`, `track_construction`, `raceway_construction`. Abgeleitet aus `highway=construction` + `construction=*`.
- **Nicht im Schema**: `highway=proposed`, `railway=proposed`, `railway=construction`. Die `subclass`-Werte für Schiene sind `rail`, `narrow_gauge`, `preserved`, `funicular`, `subway`, `light_rail`, `monorail`, `tram`; der Filter der verallgemeinerten Schienentabellen lautet `railway IN ('rail', 'narrow_gauge', 'light_rail')`. Gleise im Bau und alles Geplante kommen also aus den vorhandenen Kacheln nicht heraus.
- **Probe an echten Kacheln** (`https://tiles.openfreemap.org/planet` → 200, TileJSON, Datenstand im Pfad `20261122_124456_pt`, CORS `*`): Kachel `10/540/331` (Hamburg) enthält `motorway_construction` und `secondary_construction`; `10/538/352` (Stuttgart) `primary_construction`; `10/550/335` (Berlin) `primary_construction`, `secondary_construction`. Die Klassen sind also schon in den Kacheln, die die Seite lädt; es fehlt nur eine Stilebene mit Filter `["in", ["get","class"], ["literal", ["motorway_construction","trunk_construction","primary_construction"]]]`.
- **Für Gleise im Bau und geplante Trassen** bräuchte es einen eigenen Auszug aus OSM (Geofabrik-Auszug Deutschland, Filter mit osmium, Ergebnis als GeoJSON oder PMTiles). Aufwand mittel, kein Live-Dienst nötig.

### 5.3 Lizenzpflichten (ODbL 1.0) [V, Standardwissen; Wortlaut nicht heute nachgelesen]

- Namensnennung sichtbar an der Karte: „© OpenStreetMap-Mitwirkende“ mit Verweis auf `openstreetmap.org/copyright`. Die Seite nutzt OpenFreeMap bereits, die Nennung muss ohnehin stehen (zusätzlich OpenMapTiles/OpenFreeMap nach deren Vorgaben).
- Kartenbilder und Kacheln gelten als „Produced Work“: Namensnennung genügt.
- Ein eigener, veröffentlichter Datenauszug (z. B. GeoJSON der Wege im Bau) ist eine abgeleitete Datenbank: unter ODbL weitergeben, Quelle und Stand nennen. In der Schnittstelle also `lizenz: "ODbL 1.0"`, `quelle: "OpenStreetMap-Mitwirkende"`, `stand: <Datum des Auszugs>`.
- Nicht mit amtlichen Daten zu einem gemeinsamen Datensatz verschmelzen, ohne die Folgen (Share-Alike) zu prüfen; getrennte Ebenen nebeneinander sind unproblematisch.

---

## 6. Einordnung für den Einbau

**Sofort einbaubar** (Lizenz klar, ohne Anmeldung, mit Geometrie):

1. BVWP-2030-Vorhaben, WFS des BMV, CC BY 4.0. Sechs GeoJSON-Abrufe, zusammen rund 3 MB, CORS offen. Als statische Datei ins Repo oder über eine Function mit Cache. Beschriftung: „Vorhaben des Bedarfsplans, Planungsstand 2016/2018, Linienführung vorläufig“; Quelle „BMV, PRINS“, Lizenz CC BY 4.0.
2. Straßen im Bau aus den vorhandenen OpenFreeMap-Kacheln (`*_construction`), ODbL. Nur eine Stilebene, kein neuer Abruf. Ohne Zeitraum.
3. DB-Strecken „im Bau“ aus dem GeoPackage der DB InfraGO, CC BY 4.0, Datenstand November 2026. Einmalige Aufbereitung, halbjährlich erneuern.
4. Hamburg: Baustellen der BVM (WFS, DL-DE BY 2.0). Dazu BW und Berlin als GeoJSON, Sachsen als WMS-Bild.
5. Bayern: Bedarfsplan Bundesfernstraßen (WFS, CC BY 4.0), falls 1 für Bayern verfeinert werden soll.

**Einbaubar mit eigener Aufbereitung**:

6. BASt „Arbeitsstellen auf deutschen Autobahnen“ (CC BY 4.0, anonym, 110 MB DATEX II, Verortung über LCL). Einzige offene bundesweite Autobahn-Baustellenquelle.
7. Gleise im Bau und geplante Trassen aus einem eigenen OSM-Auszug (ODbL).

**Anmeldung oder Nachfrage nötig**:

- `verkehr.autobahn.de`: technisch ideal (GeoJSON-Linien, CORS, kein Schlüssel), aber keine Lizenz. Nachfrage bei der Autobahn GmbH.
- Autobahn GmbH in der Mobilithek (AlD, AkD, Sperrungen): Konto, Abonnement, Freischaltung; Bedingungen erst im Vertrag.
- Länder-Baustellen über den Mobilithek-Broker (NRW, NI, TH, SH, HB, HE, MV, BB, BY u. a.): Konto und Abonnement, teils offene Lizenz.
- DB BauInfoPortal: Nachfrage bei DB InfraGO wegen Lizenz.

**Nicht als offene Daten vorhanden**:

- Generalsanierung der Hochleistungskorridore (Liste, Zeiträume, Geometrien): nur Pressemitteilungen und Webseiten.
- Planfeststellungsverfahren des EBA: nur PDF je Vorhaben.
- Projektlisten von DEGES und Autobahn GmbH (Neubau, Ausbau mit Baufortschritt): nur Webseiten.
- Streckensperrungen und Baustellen im Schienennetz (strecken.info): Webanwendung ohne Lizenz und ohne dokumentierte Schnittstelle; im DB API Marketplace keine Baustellen-API gefunden (Seite 2 der Liste nicht geprüft).
- Ein Umsetzungsstand je BVWP-Projekt (geplant, planfestgestellt, im Bau, fertig) als Daten: nicht gefunden.

## 7. Was heute nicht ging oder offen blieb

| Adresse / Frage | Ergebnis |
|---|---|
| `https://mobilithek.info:8443/mobilithek/api/v1.0/publication/{id}` | Verbindung zurückgesetzt; Abruf mit Zertifikat nicht prüfbar |
| `https://overpass-api.de/api/interpreter` | keine Antwort; Zahl der Wege im Bau in Deutschland offen |
| `https://taginfo.geofabrik.de/europe:germany/…` | Verbindung abgebrochen |
| `https://www.govdata.de/ckan/api/…` ohne Browser-Kennung | 403; mit `-A "Mozilla/5.0 …"` 200 |
| `https://verkehr.autobahn.de/geoserver/vipnrw/wms?service=WFS…` | 404 |
| `https://www.autobahn.de/nutzungsbedingungen`, `https://www.autobahn.de/die-autobahn/projekte` | 404 (geratene Adressen) |
| `https://www.bayerninfo.de/de/ueber-bayerninfo/datenangebot` | 404 (geratene Adresse) |
| `https://www.dbinfrago.com/web/aktuelles/generalsanierung` | 404 (geratene Adresse) |
| `https://bauprojekte.deutschebahn.com/getStateProjects/hamburg` | 500 |
| Location Code List der BASt (ZIP, 12 MB) | Seite gelesen, Datei nicht geladen; Koordinaten darin nicht selbst gesehen |
| DB API Marketplace, Seite 2 der API-Liste | nicht gesehen |
| Bedeutung von `providerApprovalAnonymousAccessRequired` in der Mobilithek | nicht dokumentiert gefunden; nur das Verhalten geprüft |
| Ob „im Bau“ im DB-Streckennetz auch Umbauten im Bestand meint | in der Beschreibung nicht erklärt |
| Zeitplan der Generalsanierung | nur aus Suchtreffern, nicht an der Quelle gelesen |
