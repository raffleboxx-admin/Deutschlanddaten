# Miet- und Immobilienpreise: offene Quellen (Recherche 15. Dezember 2026)

Ziel: Miet- und Kaufpreisangaben über das hinaus verbessern, was schon eingebunden ist (Zensus-Gittermieten 100 m und 1 km, Wohnlagen Berlin, Bodenrichtwerte der Länder, Immobilienrichtwerte und Grundstücksmarktdaten NRW, INKAR-Baulandpreise). Geprüft am 15. Dezember 2026 an der Primärquelle: Dienst abgerufen (GetCapabilities, Stichprobe, Download) oder Lizenz in Metadaten bzw. auf der Seite des Herausgebers gelesen. Was nicht belegt werden konnte, steht als „unklar“.

Urteile: **einbaubar** (offene Lizenz belegt, Zugang ohne Anmeldung), **nur nicht kommerziell**, **nicht zulässig**, **unklar**.

## 1. Immobilienrichtwerte und Grundstücksmarktdaten der Länder

Suche im Geodatenkatalog der GDI-DE (CSW `gdk.gdi-de.org`, Volltext „Immobilienrichtwert“, 15.12.2026): 9 Treffer, alle aus NRW (Land, Dortmund, Duisburg, Herford, Dinslaken). In den BORIS-Diensten von Brandenburg (`isk.geobasis-bb.de/ows/boris_wms`), Sachsen (`…/wms/boris_aktuell`), Niedersachsen (`opendata.lgln.niedersachsen.de/doorman/noauth/boris_wms`) und Thüringen (`…/boris/boris_wfs`) gibt es keine Ebene mit Immobilienrichtwerten oder Vergleichsfaktoren (Ebenentitel geprüft).

| Quelle | Lizenz mit Beleg | Auflösung | Zugang | Urteil |
|---|---|---|---|---|
| Niedersachsen: Landesgrundstücksmarktdaten und Grundstücksmarktberichte (Oberer Gutachterausschuss) | dl-de/by-2-0, Wortlaut „Für die Grundstücksmarktberichte und Landesgrundstücksmarktdaten gilt die Lizenz … dl-de/by-2-0“, Quellenvermerk „© Oberer Gutachterausschuss für Grundstückswerte Niedersachsen [Jahr]“ plus `https://immobilienmarkt.niedersachsen.de` ([Nutzungsbedingungen](https://www.gag.niedersachsen.de/startseite/grundstucksmarktberichte/nutzungsbedingungen/nutzungsbedingungen-197313.html)) | Landkreis/Teilmarkt, teils Gemeinde | Nur interaktive Dashboards und PDF (gag.niedersachsen.de); keine maschinenlesbare Datei gefunden | unklar (Lizenz ja, Zugang nein) |
| Niedersachsen: Immobilienrichtwerte und Immobilien-Preis-Kalkulator | Katalogeintrag GDI-DE gemischt; LGLN nennt für entgeltfreie Produkte seit 9.6.2024 CC BY 4.0, das Portal OpenGeoData.NI dl-de/by-2-0 | Richtwertzone | Nur Web-Anwendung immobilienmarkt.niedersachsen.de; kein WMS/WFS gefunden; Metadatenkatalog Niedersachsen am 15.12.2026 in Wartung | unklar (wie in `luecken-2026-12.md`) |
| Hessen: „Grundstücksmarktdaten HE“ (HVBG) | dl-de/zero-2-0 laut ISO-Metadaten im GDI-DE-Katalog („Jede Nutzung ist ohne Einschränkungen oder Bedingungen zulässig“) | Region/Teilmarkt | Downloadcenter `gds.hessen.de` (Immobilienwerte → Regionale Immobilienmarktberichte); laut [HVBG](https://hvbg.hessen.de/immobilienwertermittlung/marktdaten) kostenfrei, Inhalt dort PDF; Vergleichsfaktoren und „Generalisierte Bodenwerte“ ohne Format und Lizenz genannt | unklar (Lizenz ja; ob Tabellen statt PDF, nicht geprüft) |
| Brandenburg, Sachsen, Thüringen | BORIS-Dienste offen (dl-de/by-2-0, CC BY 4.0), aber ohne Immobilienrichtwerte | – | – | nicht vorhanden |
| Bayern, Baden-Württemberg, Rheinland-Pfalz, Saarland, Schleswig-Holstein, Mecklenburg-Vorpommern, Sachsen-Anhalt, Bremen, Hamburg | kein offener Datensatz mit Immobilienrichtwerten gefunden (GDI-DE, GovData) | – | – | unklar / nicht gefunden |
| Berlin: Kauffälle 2025 (Gutachterausschuss) | dl-de/zero-2-0 (`ows:Fees` im [WFS](https://gdi.berlin.de/services/wfs/kauffaelle_2025?request=GetCapabilities&service=WFS)) | Punkt je Kauffall, 9 Teilmärkte (Eigentumswohnungen 2025: 15.828) | WFS `gdi.berlin.de/services/wfs/kauffaelle_2025`, GeoJSON; Merkmale nur `id`, `kauftyp`, **kein Preis** | einbaubar, Nutzen gering (nur Zahl der Verkäufe im Umkreis) |
| Oldenburg: Kaufpreise für Bauland seit 1992 | dl-de/by-2-0 (GovData `kaufpreise-fur-bauland`) | ganze Stadt | CSV `opendata.oldenburg.de/sites/default/files/0408_Kaufpreise-fuer-Bauland_0.csv` | einbaubar, Nutzen gering (eine Stadt, kein Ort) |

## 2. GREIX (Kiel Institut, Uni Bonn, Gutachterausschüsse)

| Quelle | Lizenz mit Beleg | Auflösung | Zugang | Urteil |
|---|---|---|---|---|
| GREIX Kaufpreisindex und Mietindex | keine Lizenz gefunden: weder auf greix.de (Seite lädt Texte aus einem CMS) noch in der [Dokumentation](https://www.ifw-kiel.de/fileadmin/Dateiverwaltung/IfW-Publications/fis-import/54eeb904-b7ff-4963-aa0d-893d58a01b86-GREIX_Documentation_de.pdf); Pressetexte sagen nur „frei verfügbar“ | rund 20 Städte, Stadtteile; Quartale | Export der Web-Anwendung über `api.greixx.net/api-v1/…/metrics/download/xlsx/` (nicht dokumentierte Schnittstelle) | nicht zulässig, solange keine Lizenz vorliegt; Anfrage an greix@ifw-kiel.de möglich |

## 3. Wohngeld-Mietenstufen je Gemeinde

| Quelle | Lizenz mit Beleg | Auflösung | Zugang | Urteil |
|---|---|---|---|---|
| Anlage zu § 1 Abs. 3 Wohngeldverordnung (BMWSB) | amtliches Werk nach § 5 Abs. 1 UrhG (Verordnungstext), damit frei | Gemeinden ab 10.000 Einwohnern einzeln, übrige über ihren Kreis; Stufen I–VII | Geltende Anlage (2023–2026): `gesetze-im-internet.de/wogv/anlage.html` und `…/wogv/xml.zip` (am 15.12.2026 HTTP 503, nicht geprüft). Neue Anlage „ab dem 1. Januar 2027“ in [BR-Drs. 474/26](https://dserver.bundestag.de/brd/2026/0474-26.pdf) (geprüft: Gebietsstand 31.3.2025, Daten Wohngeldstatistik 2023/2024; Tabelle „Gemeinde – Mietenstufe“ je Land, danach „Kreis – Mietenstufe“). Nur Namen, kein Gemeindeschlüssel: Abgleich über Name und Land nötig | einbaubar, Aufwand mittel. Achtung: Gesetz am 9.12.2026 im Ausschuss mit Änderungen angenommen ([hib 1018/2026](https://www.bundestag.de/1244236)); endgültige Anlage erst nach Verkündung im BGBl übernehmen. Destatis bietet keine Datei an ([Wohngeld-Seite](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Soziales/Wohngeld/_inhalt.html)) |

## 4. Zensus 2022: Nettokaltmiete je Gemeinde

| Quelle | Lizenz mit Beleg | Auflösung | Zugang | Urteil |
|---|---|---|---|---|
| Regionaltabelle „Gebäude und Wohnungen“, Blatt „CSV-Wohnungen“ | dl-de/by-2-0 (wie in `tools/zensus_kreise/build.py`) | **Gemeinde** (10.786 Zeilen, 103 ohne Mietwert; Spanne 1,91 bis 13,84 €/m²), dazu Gemeindeverbände | `destatis.de/static/DE/zensus/gitterdaten/Regionaltabelle_Gebaeude_Wohnungen.xlsx` (21 MB, am 15.12.2026 geladen). Felder: `QMMIETE` (Durchschnitt €/m²), `MIETE_EURM2_2__01…10` (vermietete Wohnungen in zehn Mietklassen von unter 4 bis 20 €/m² und mehr), `WOHNFLAECHE_20S__01…10`, `BAUJAHR_10JA__*` (Bestand, nicht mit Miete gekreuzt) | **einbaubar**, Aufwand klein: dieselbe Datei liest das Projekt schon für die Kreise, bisher nur Kreiszeilen |
| Zensusdatenbank `ergebnisse.zensus2022.de` (Kreuztabellen Miete × Wohnfläche/Baujahr, z. B. 4000W-0004 je Kreis) | dl-de/by-2-0 (Datenbank der Statistischen Ämter) | Kreis, teils Gemeinde | Web-Oberfläche frei; die REST-Schnittstelle lehnt Gastzugang ab (Code 15 „nicht berechtigt“, getestet 15.12.2026) | unklar: Kreuztabellen je Gemeinde nicht gefunden; automatischer Abruf nur mit Anmeldung, also nicht zulässig |

## 5. Mietspiegel und Wohnlagen in Städten

| Quelle | Lizenz mit Beleg | Auflösung | Zugang | Urteil |
|---|---|---|---|---|
| **Hamburg: Wohnlagenverzeichnis** (BSW) | dl-de/by-2-0, Quellenvermerk „Freie und Hansestadt Hamburg, Behörde für Stadtentwicklung und Wohnen“ (`ows:Fees` im [WFS](https://geodienste.hamburg.de/HH_WFS_Wohnlagen?SERVICE=WFS&REQUEST=GetCapabilities)) | **Adresse** (Punkt, Straße, Hausnummer, PLZ, Stadtteil, „Gute/Normale Wohnlage“) | WFS `geodienste.hamburg.de/HH_WFS_Wohnlagen`, Typ `app:wohnlagen` (Namensraum `http://www.deegree.org/app`), auch OGC-API `api.hamburg.de/datasets/v1/wohnlagen`, CSV/JSON-Download | **einbaubar**, klein (wie `lib/wohnlage.js`) |
| **Hamburg: Mietenspiegel 2025** | dl-de/by-2-0 (`ows:Fees` im [WFS](https://geodienste.hamburg.de/HH_WFS_Mietenspiegel?SERVICE=WFS&REQUEST=GetCapabilities)) | Tabelle: Mittelwert und Spanne €/m² je Baualter, Ausstattung, Wohnlage, Wohnfläche; Erhebungsstand 1.4.2025 | WFS `HH_WFS_Mietenspiegel`, Typen `app:mietenspiegel_daten`, `app:mietenspiegel_metadaten` | **einbaubar**, klein; zusammen mit der Wohnlage ergibt sich die Spanne der Vergleichsmiete an der Adresse (Hinweis des Herausgebers auf die Broschüre mitgeben) |
| Dortmund: Mietspiegel 2025–2026 | dl-de/zero-2-0 (GovData `mietspiegel-2025-2026-fortschreibung`, Ressourcen-Lizenz) | Mietspiegelgebiet, Stadtbezirk, Unterbezirk × Wohnfläche × Baualter, Zu- und Abschläge | CSV/JSON `open-data.dortmund.de/api/v2/catalog/datasets/fb64-mietspiegel-2025-2026/exports/csv` (geladen) | einbaubar, mittel (Unterbezirke als Flächen nötig) |
| Wuppertal: Wohnlagen und Adressen mit Wohnlage (Gutachterausschuss) | dl-de/by-2-0 (GovData `wohnlagen-wuppertal6bf96`, `georeferenzierte-bestandsadressen-mit-wohnlage-wuppertalf82a7`) | Fläche bzw. Adresse; Stand 10.3.2026 | `daten.wuppertal.de/Infrastruktur_Bauen_Wohnen/Wohnlagen_EPSG4326_JSON.json`, Adressen als CSV-ZIP | einbaubar, klein |
| Bielefeld: Wohnlagenkarte 2026 (Gutachterausschuss) | CC BY 4.0 (GovData `wohnlagenkarte-2026`, Ressourcen-Lizenz) | Fläche | WFS/WMS über open-data.bielefeld.de | einbaubar, klein (WFS-Adresse aus der Ressource holen) |
| Hamm: Wohnlage | dl-de/by-2-0 laut GovData (`wohnlage-in-hamm9559f`); im ISO-Datensatz zugleich „verwaltungsintern freigegeben“ (Zuordnung im Sammelergebnis nicht eindeutig) | Adresse, drei Klassen | nur WMS `hamm.de/wmsserver/qgisserver/…&layer=wohnlage` | unklar, vor Einbau Metadatensatz einzeln prüfen |
| Berlin: Wohnatlas, Angebotsmieten | dl-de/zero-2-0 (`ows:Fees` im WFS `wa_01_angebotsmieten`) | Prognoseraum, Median der Angebotsmieten; jüngste Ebene 2022 | WFS `gdi.berlin.de/services/wfs/wa_01_angebotsmieten` | einbaubar laut Lizenz; Datengrundlage (vermutlich Inseratsdaten) nicht genannt, alt |
| Rastatt, Ettlingen (Mietspiegel) | CC BY 4.0 bzw. „CC BY“ ohne Version (GovData) | Stadt, Tabelle | nur PDF | einbaubar nur von Hand, geringer Nutzen |
| Minden (Mietspiegel 2026) | dl-de/zero-2-0 (GovData) | Stadt | nur PDF | wie oben |
| Baden-Baden (Mietspiegel) | CC BY-ND 4.0 (GovData) | Stadt | PDF | nicht zulässig (keine Bearbeitung erlaubt) |
| Leipzig: LWB-Angebotsmieten nach Baualter 2012–2021 | dl-de/by-2-0 (GovData) | ganze Stadt, nur ein Wohnungsunternehmen | CSV `opendata.leipzig.de/…/angebotsmietenlwb.csv` | einbaubar, kaum Nutzen |
| München, Köln, Düsseldorf, Frankfurt, Dresden, Bremen | kein offener Datensatz zu Mietspiegel oder Wohnlage gefunden (GovData, GDI-DE, Websuche); München: Wohnlagenkarte nur in Broschüre und auf mietspiegel-muenchen.de | – | – | unklar / nicht gefunden |

## 6. BBSR-Angebotsmieten (Wohnungsmarktbeobachtung)

| Quelle | Lizenz mit Beleg | Auflösung | Zugang | Urteil |
|---|---|---|---|---|
| Angebotsmieten je Kreis | Grundlage sind laut BBSR die Datenbanken der IDN ImmoDaten GmbH (Inserate aus über 120 Portalen); eine Freigabe zur Weitergabe unter offener Lizenz ist nicht belegt; Downloadseite des BBSR am 15.12.2026 nicht gefunden (alte Adresse 404) | Kreis | – | nicht zulässig; deckt sich mit der Regel `FREMD` in `tools/inkar/build.py` (IDN-Kennzahlen bleiben weg) |

## 7. Destatis Häuserpreisindex (Statistik 61262)

| Quelle | Lizenz mit Beleg | Auflösung | Zugang | Urteil |
|---|---|---|---|---|
| Häuserpreisindex, Preisindizes selbst genutztes Wohneigentum (GENESIS 61262-0001 bis -0004) | GENESIS-Online: dl-de/by-2-0; übrige Tabellen auf destatis.de „Vervielfältigung und Verbreitung … mit Quellennachweis gestattet“ ([Impressum](https://www.destatis.de/DE/Service/Impressum/_inhalt.html)) | Bund; Tabelle „Preisindizes für Wohnimmobilien nach Kreistypen“ mit TOP-7-Metropolen (als Gruppe), kreisfreien Großstädten, dicht und dünn besiedelten ländlichen Kreisen ([PM 336/26](https://www.destatis.de/DE/Presse/Pressemitteilungen/2026/09/PD26_336_61262.html)); Basis 2025, Quartale | Tabellen auf destatis.de; GENESIS-Webservice lehnt Gastzugang ab (Code 15, getestet 15.12.2026) | einbaubar als Kreistyp-Entwicklung (Zuordnung jedes Kreises über den Kreistyp 2024 des BBSR), Aufwand klein–mittel; keine Werte je Ort |

## 8. Kosten der Unterkunft (Angemessenheitsgrenzen)

| Quelle | Lizenz mit Beleg | Auflösung | Zugang | Urteil |
|---|---|---|---|---|
| Richtlinien der Kreise und kreisfreien Städte (§ 22 SGB II) | je Träger; kein offener Gesamtdatensatz gefunden (GovData: kein Treffer zu „Angemessenheit“ außer Energie) | Kreis bzw. Vergleichsraum | einzelne PDF der Jobcenter; die Sammlung von Harald Thomé ist privat und ohne Lizenz | nicht zulässig als Gesamtdatensatz; einzelne Träger nur bei offener Lizenz |

## Rangliste der nächsten Schritte

1. **Hamburg: Wohnlage an der Adresse und Mietenspiegel 2025** (dl-de/by-2-0, WFS). Erste Stadt des Projekts, Adressgenauigkeit, beide Dienste geprüft. `lib/wohnlage.js` um Hamburg erweitern (nächste Adresse im Kasten, Typ `app:wohnlagen`) und aus `app:mietenspiegel_daten` die Zeilen zur Wohnlage ausgeben (Mittelwert und Spanne je Baualter und Wohnfläche). Danach nach demselben Muster Wuppertal (Adressen-CSV) und Bielefeld (WFS).
2. **Zensus-2022-Miete je Gemeinde** aus der schon genutzten Regionaltabelle: `QMMIETE` und die zehn Mietklassen je Gemeinde in `v1/gemeinde` bzw. `v1/kennzahlen` (Kreiswert bleibt). Bundesweit, eine Datei, kein neuer Dienst. Hinweis auf Stichtag 15.5.2022 und Bestandsmieten (keine Angebotsmieten) mitgeben.
3. **Wohngeld-Mietenstufe je Gemeinde**: eingebaut in 1.162.0 (`v1/mietenstufe`), geltende Anlage und Entwurf ab 2027 nebeneinander; nach Verkündung im BGBl auf den verkündeten Text umstellen. Bundesweit, amtlich, frei; Abgleich der Gemeindenamen mit den Schlüsseln nötig. Liefert an jeder Adresse eine leicht verständliche Einordnung des örtlichen Mietniveaus (I bis VII).

Zurückgestellt: GREIX (Lizenz anfragen), BBSR-Angebotsmieten und KdU (nicht zulässig), Niedersachsen und Hessen (Lizenz offen, aber keine maschinenlesbaren Werte gefunden), Destatis-Kreistypen (geringer Ortsbezug).
