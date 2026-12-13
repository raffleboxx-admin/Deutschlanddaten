# Gibt es so etwas schon? Recherche zum Lagebild Deutschland

Stand: 9. Dezember 2026. Recherche aus einer Cloud-Sitzung (Websuche, Abruf der Seiten per HTTP).

## Wie geprüft wurde, und was das wert ist

- **[geprüft]**: Seite am 9.12.2026 abgerufen, Inhalt gelesen.
- **[erreichbar]**: Adresse antwortet (HTTP 200), der Inhalt war aber nicht lesbar, weil die Seite nur mit JavaScript rendert. Angaben zum Inhalt stammen dann aus Suchtreffern oder Vorwissen.
- **[nicht geprüft]**: aus dieser Sitzung nicht erreichbar oder gesperrt (403). Angaben aus Vorwissen (Wissensstand Mitte 2026) oder Suchtreffern.

Eine Nicht-Existenz lässt sich nicht beweisen. Die Suche lief über eine US-Suchmaschine und hat deutsche Hobbyprojekte schlecht abgedeckt. Die Aussage "kein gleichwertiges Angebot gefunden" heißt: in rund 150 geprüften Adressen und einem Dutzend Suchanfragen nicht gefunden.

## Urteil

1. Ein gleichwertiges Angebot, das Kreisstatistik, Live-Ebenen, 3D-Gebäude und eine offene "alles zu dieser Koordinate"-Schnittstelle in einer Karte verbindet, wurde nicht gefunden.
2. Jeder einzelne Baustein existiert aber schon, meist amtlich und meist besser als im Projekt: Kreisstatistik (Deutschlandatlas, Regionalatlas, INKAR), Zensus als Gitter (Zensus-Atlas, bis 100 m), Unfälle punktgenau (Unfallatlas), Warnungen (NINA, Naturgefahrenportal), Strom (SMARD, Energy-Charts), Pegel, Luft, 3D-Stadtmodell mit Echtzeitdaten (Geoportal Hamburg).
3. Am nächsten kommen zwei Dinge aus verschiedenen Richtungen: der Deutschlandatlas der Bundesregierung (82 Karten, gleiche Themen einschließlich Straftaten und Wohnungseinbrüche, aber ohne Live-Daten, ohne 3D, ohne API) und das Geoportal Hamburg mit Urban Data Platform (3D, Echtzeit, offene Schnittstellen, aber nur Hamburg und ein Fachwerkzeug).
4. Die Lücke ist die Verbindung: eine Karte von Deutschland bis zum Haus, für Laien bedienbar, und vor allem eine einzige JSON-Antwort je Koordinate oder Kreis mit Quelle, Stand und Lizenz. Eine solche Schnittstelle bietet keines der geprüften Angebote; bund.dev dokumentiert nur die einzelnen Behörden-APIs.
5. Die Lücke ist also Bündelung, nicht neue Daten. Ihr Wert hängt daran, dass die gebündelten Zahlen mindestens so gut sind wie die Originale. Das ist heute nicht der Fall: Das Projekt zeigt Zensus und Unfälle je Kreis, die Ämter zeigen dieselben Daten im 100-m-Gitter und als Einzelpunkte.
6. Die starken Anbieter sind besser bei Tiefe (INKAR: mehrere hundert Indikatoren, Zeitreihen), Feinheit (Gitter, Punktdaten), Herkunft (Originalquelle statt GitHub-Projekte Dritter) und Dauerbetrieb.
7. Der "Digitale Zwilling Deutschland" des BKG ist kein Konkurrent für Bürger: Laut Projektseite läuft er bis Dezember 2026 und nennt als Nutzer nur Bundesbehörden, einen öffentlichen Viewer nennt die Seite nicht.
8. Mehrere frühere Versuche in derselben Nische sind eingestellt (Datenguide: API seit Juni 2024 abgeschaltet; Deutschland123: "ruht bis auf weiteres"). Das spricht für die Lücke, aber auch für das Risiko beim Dauerbetrieb.

## Stand der Qualität (13. Dezember 2026)

Punkt 5 und 6 des Urteils galten am 9. Dezember 2026. Seither:

- Herkunft: Kriminalität kommt direkt vom BKA, Wohnen aus der Regionaltabelle des Zensus, Alter, Arbeit und Wirtschaft aus der Regionalstatistik, Unfälle je Kreis aus der amtlichen Tabelle 46241-01-04-4 (bis 13. Dezember 2026 aus den Atlaspunkten mit nur rund 92 %, in Niedersachsen 76 %). Keine Kreisebene stützt sich mehr auf Aufbereitungen Dritter.
- Feinheit: Zensus im 1-km- und 100-m-Gitter, Unfälle als Einzelpunkte im Umkreis der Adresse (mit Angabe, wie viel der Atlas im Kreis enthält), dazu Landesdienste am Punkt (Bebauungsplan, Lärm, Denkmal, Grundwasser und andere, siehe `docs/bau.md`).
- Dauerbetrieb: täglicher Abgleich mit `/api/status`; seit 13. Dezember 2026 legt der Ausfall einer Quelle den Abgleich der übrigen nicht mehr lahm.
- Tiefe: seit 13. Dezember 2026 `v1/kennzahlen` mit INKAR des BBSR, 470 Kennzahlen (Kreise mit Zeitreihen, teils ab 1995; 225 davon auch für 10.978 Gemeinden), mit Beschreibung, Berechnung und amtlicher Grundlage je Kennzahl; in der Ortsauskunft als „Mehr Zahlen zu Gemeinde und Kreis“. Ausgelassen sind 41 Kennzahlen, deren Grundlage ein Unternehmen oder Verband ist.
- Ausschreibungen gegenüber den Bezahldiensten: seit 13. Dezember 2026 zusätzlich die nationalen Ausschreibungen der Vergabeplattformen in Nordrhein-Westfalen (vergabe.NRW, dl-de/zero-2-0), beim ersten Lauf 224 Bekanntmachungen, die nicht im Bekanntmachungsservice standen. Außerhalb Nordrhein-Westfalens bleibt der Abstand: Die Bezahldienste lesen Hunderte Portale und Gemeindeseiten, für die es keine offene Lizenz gibt.
- Weiter schwächer als die Ämter: die Ämter bleiben Originalquelle und haben ihren Dauerbetrieb gesichert; das Projekt verweist an jeder Zahl auf sie. Betreiberangaben gelten nach Entscheidung des Nutzers (13. Dezember 2026) nicht als Mangel.

## Die 8 nächsten Angebote

| Name | Adresse | Unterschied in einem Satz |
|---|---|---|
| Deutschlandatlas (Bundesregierung) | https://deutschlandatlas.bund.de/ | 82 amtliche Karten zu denselben Themen, aber eine Karte je Indikator, keine Live-Daten, kein 3D, keine API (nur Download). |
| Regionalatlas / Stadt.Land.Zahl (Statistische Ämter) | https://regionalatlas.statistikportal.de/ | Über 160 Indikatoren je Kreis aus der Originalquelle, aber reine Statistik-Karte ohne Straßenebene und Live-Daten. |
| Zensus-Atlas 2022 | https://atlas.zensus2022.de/ | Zensus im 10-km-, 1-km- und 100-m-Gitter, also feiner als das Projekt; nur Zensus, kein anderes Thema. |
| Unfallatlas | https://unfallatlas.statistikportal.de/ | Jeder Unfall mit Personenschaden als Punkt, also adressnah statt je Kreis; nur Unfälle. |
| Geoportal Hamburg / Urban Data Platform | https://geoportal-hamburg.de/geo-online/ | 3D-Stadtmodell, Echtzeitdaten und offene Schnittstellen in einer amtlichen Karte, aber nur Hamburg und für Fachleute gebaut. |
| Naturgefahrenportal (DWD) und NINA | https://www.naturgefahrenportal.de/ , https://warnung.bund.de/meldungen | Amtliche Warnungen und ortsbezogene Gefahren live, aber ohne Statistik und ohne 3D. |
| HamburgUnderground3D | https://vulevu228.github.io/HamburgUnderground3D/ | Dieselben Hamburger Daten (LoD2, Gleise, Tunnel) schöner in 3D, aber nur Bahnnetz und Gebäude, keine Statistik, keine API. |
| bund.dev (bundesAPI) | https://bund.dev/ | Dokumentiert die Behörden-Schnittstellen (NINA, DWD, Pegel, Luft, SMARD) einzeln; keine Karte, keine gebündelte Antwort je Ort. |

## Einzelbefunde

### Amtliche Portale

**Deutschlandatlas** – https://deutschlandatlas.bund.de/ – **[geprüft]**
- Betreiber: BMWSB, BMLEH, BMBFSFJ; beteiligt BBSR, BKG, Destatis, Thünen-Institut.
- Inhalt: 82 interaktive Karten in neun Themen, darunter "Wie wir wohnen" und "Unsere Sicherheit" (Straftaten, Wohnungseinbrüche, Erreichbarkeit der Polizei). Im Oktober 2026 wurden 30 Karten aktualisiert und 5 neu aufgenommen.
- Aktueller Zustand: Die Startseite meldet, dass die Kartenanwendungen "aufgrund einer kritischen IT-Schwachstelle vorsorglich und vorübergehend vom Netz genommen" wurden.
- Statistik + Live + 3D: nur Statistik. API: keine genannt, Daten als Download mit Archiv.
- Fehlt gegenüber dem Projekt: Live-Ebenen, Straßen- und 3D-Ebene, Abfrage je Koordinate, mehrere Themen in einer Ansicht.
- Besser: amtliche Herkunft, mehr Themen (Gesundheit, Bildung, Erreichbarkeit), zum Teil unterhalb der Kreisebene.

**INKAR (BBSR)** – https://www.inkar.de/ – **[nicht geprüft]** (TLS-Fehler aus dieser Sitzung)
- Laut Suchtreffer über 700 Indikatoren auf mehreren Raumebenen mit Zeitreihen. Karten, Tabellen, Download.
- Nur Statistik, keine Live-Daten, kein 3D. Eine offene API ist mir nicht bekannt.
- Besser: mit Abstand die größte Indikatorensammlung auf Kreis- und Gemeindeebene.

**Regionalatlas und Stadt.Land.Zahl** – https://regionalatlas.statistikportal.de/ , https://www.statistikportal.de/de/stadt-land-zahl-info – **[geprüft]** (Stadt.Land.Zahl), **[erreichbar]** (Regionalatlas)
- Betreiber: Statistische Ämter des Bundes und der Länder. Über 160 Indikatoren für Länder, Regierungsbezirke, Kreise.
- Stadt.Land.Zahl vergleicht Kreise direkt miteinander; Quelle ist die Regionaldatenbank (https://www.regionalstatistik.de/), die eine eigene amtliche API hat.
- Fehlt: Live, 3D, Straßenebene, Kriminalität.

**Zensus-Atlas** – https://atlas.zensus2022.de/ – **[erreichbar]**, Inhalt aus Suchtreffern
- Betrieben vom Statistischen Landesamt NRW. 14 interaktive Karten im 10-km-, 1-km- und 100-m-Gitter; WMS/WCS-Dienst; Gitterdaten als CSV.
- Ob Miete und Leerstand in allen Gitterweiten interaktiv gezeigt werden, wurde nicht geprüft.
- Wichtig für das Projekt: Der Atlas ist beim Zensus feiner als das Lagebild (Kreis). Hinweis: zensus2022.de leitet inzwischen auf destatis.de um.

**Unfallatlas** – https://unfallatlas.statistikportal.de/ – **[erreichbar]**
- Statistische Ämter. Unfälle mit Personenschaden als Punkte, Download als Open Data. Kein Abfragedienst je Koordinate bekannt.
- Feiner als das Projekt (Punkt statt Kreis).

**GovData** – https://www.govdata.de/ – **[erreichbar]**
- Metadatenportal von Bund und Ländern. Katalog, keine Karte, keine Fachdaten-API. Kein Konkurrent, sondern Fundstelle.

**Dashboard Deutschland (Destatis)** – https://www.dashboard-deutschland.de/ – **[geprüft]** (API antwortet)
- Konjunktur-, Arbeitsmarkt- und Energieindikatoren für Deutschland insgesamt, teils täglich. Die Schnittstelle `/api/dashboard/get` liefert JSON; dokumentiert wird sie von der Community (bund.dev), nicht von Destatis.
- Keine Kreisebene, keine Karte bis zur Straße, kein 3D.

**Digitaler Zwilling Deutschland (BKG)** – https://bkg.bund.de/digiz-de – **[geprüft]**
- Laufzeit laut Seite August 2022 bis Dezember 2026. Bundesweit einheitliches 3D-Modell aus Befliegung, Aktualisierung alle drei Jahre geplant.
- Die Seite nennt nur "Datenverfügbarkeit für Bundesbehörden". Öffentlicher Viewer, Lizenz, Open Data: nicht genannt.
- Kein Bürgerangebot. Als Datenquelle vielleicht später interessant; ob die Daten offen werden, ist offen.

**basemap.de (AdV/BKG)** – https://basemap.de/ – **[geprüft]** (Startseite), Viewer **[erreichbar]**
- Amtliche Vektor- und Rasterkarten für ganz Deutschland, operativ seit 2022, dazu basemap.world seit November 2024.
- Ein 3D-Gebäudedienst aus den LoD2-Daten der Länder ist dokumentiert (BKG-Dokument "basemap.de 3D"); ein Suchtreffer von 2024 nennt einen 3D-Viewer als Beta. Die damalige Seite gibt heute 404. Ob der Viewer heute 3D-Gebäude bundesweit zeigt: **nicht geprüft**.
- Für das Projekt wichtig: Amtliche LoD2-Gebäude gibt es bundesweit (Produkt LoD2-DE), nicht nur für Hamburg.

**Mobilithek** – https://mobilithek.info/ – **[erreichbar]**
- Datenplattform des Bundesverkehrsministeriums für Mobilitätsdaten. Datenmarkt, keine Karte für Endnutzer; manche Angebote brauchen Anmeldung (Vorwissen).

**UBA Luftdaten** – https://luftdaten.umweltbundesamt.de/ – **[erreichbar]**
- Stationsmesswerte und Luftqualitätsindex, mit offener API (Vorwissen). Nur Luft.

**NINA / warnung.bund.de** – https://warnung.bund.de/meldungen – **[erreichbar]**
- BBK. Amtliche Warnungen (Bevölkerungsschutz, Wetter, Hochwasser) als Karte und App. Schnittstelle vorhanden, von bund.dev dokumentiert.

**Naturgefahrenportal (DWD)** – https://www.naturgefahrenportal.de/ – **[geprüft]**
- Aktuelle Warnungen plus "ortsbezogene Gefahren und Risiken" und Vorsorgehinweise. Stand nicht in der Aufgabenliste, ist aber beim Thema Warnungen der stärkste amtliche Wettbewerber.

**SMARD (Bundesnetzagentur)** – https://www.smard.de/ – **[erreichbar]**; **Energy-Charts (Fraunhofer ISE)** – https://www.energy-charts.info/ , API https://api.energy-charts.info/ – **[erreichbar]**
- Strommix und Marktdaten, beide mit abrufbaren Daten. Energy-Charts hat auch eine Kraftwerkskarte. Keine Verbindung zu Statistik oder 3D.

**DWD WarnWetter und Open Data** – https://www.dwd.de/DE/leistungen/warnwetterapp/warnwetterapp.html , https://opendata.dwd.de/ – **[erreichbar]**

**Pegelonline (WSV)** – https://pegelonline.wsv.de/ , REST-API dokumentiert – **[erreichbar]**

**Geoportal.de (BKG, GDI-DE)** – https://www.geoportal.de/ – **[erreichbar]**
- Bundesweiter Kartenviewer für Geodatendienste der Behörden. Fachlich breit, für Laien sperrig. Inhalt heute nicht gelesen.

### Städtische Zwillinge

**Hamburg** – **[geprüft]** bzw. **[erreichbar]**
- Geo-Online https://geoportal-hamburg.de/geo-online/ (Masterportal; das 2024 veröffentlichte stadtweite 3D-Modell mit über 380.000 Gebäuden ist laut Suchtreffer dort zu sehen), Verkehrsportal https://geoportal-hamburg.de/verkehrsportal/ , UDP-Cockpit https://geoportal-hamburg.de/udp-cockpit/ , Urban Data Platform https://www.urbandataplatform.hamburg/ .
- Die Urban Data Platform führt laut Suchtreffern Echtzeitdaten (Verkehrszählung, Leihräder, Ladesäulen, Radzählung, Ampeln). Welche davon im 3D-Modus sichtbar sind: nicht geprüft.
- Connected Urban Twins (https://www.connectedurbantwins.de/): Projekt von Hamburg, Leipzig, München, 2021 bis 2025, beendet; die Seite bleibt als Wissensspeicher. Nachfolge in Hamburg: Zentrum Digitaler Zwilling (https://digital.hamburg.de/digitale-stadt/digitaler-zwilling-hamburg).
- Unterschied: Hamburg kann fast alles, was das Projekt für Hamburg will, mit mehr und amtlichen Daten. Es fehlen die bundesweite Sicht, die Kreisstatistik (Kriminalität, Zensus-Vergleiche) und eine einfache Oberfläche.

**München** – https://geoportal.muenchen.de/ – **[nicht geprüft]** (503)
- Partner in CUT, eigener Digitaler Zwilling. Öffentlicher 3D-Viewer heute nicht bestätigt.

**Leipzig** – https://www.leipzig.de/rathaus/statistik-und-daten/geodaten-und-karten/3d-stadtmodell – **[erreichbar]**
- Seite zum 3D-Stadtmodell existiert. Umfang des öffentlichen Viewers nicht gelesen.

**Berlin** – https://www.businesslocationcenter.de/berlin3d-downloadportal/ und https://berlin.virtualcitymap.de/ – **[erreichbar]**
- 3D-Stadtmodell mit Downloadportal (Berlin Partner). Ohne Live-Daten (Vorwissen). Daneben Umweltatlas Berlin (https://www.berlin.de/umweltatlas/) für Luft, Lärm, Grün.

**Stuttgart** – https://3d.stuttgart.de/ **[erreichbar]**, Projektseite **[geprüft]**
- "Digitaler Zwilling Mobilität und Umwelt", Förderprojekt 2020 bis 2024, mit 3D-Demonstrator. Die Projektseite nennt keinen öffentlichen Viewer mit Echtzeitdaten.

**Länder**: Digitaler Zwilling Sachsen (https://www.digitalerzwilling.sachsen.de/ , **[geprüft]**: 3D-Modell des Freistaats, öffentlicher Viewer auf der Seite nicht genannt), BayernAtlas (https://atlas.bayern.de/ , **[erreichbar]**), Geoportal NRW (https://www.geoportal.nrw , **[erreichbar]**; NRW stellt LoD2 und 3D-Mesh offen bereit).

### Kommerzielle und journalistische Angebote

- **Zeit Online, Spiegel**: Seiten aus dieser Sitzung gesperrt (403) oder nicht gezielt auffindbar. **[nicht geprüft]**. Aus Vorwissen: Beide veröffentlichen regelmäßig einzelne Kreiskarten zu einem Thema (Mieten, Wahlen, Hitze), aber kein dauerhaftes Werkzeug mit vielen Ebenen und keine API.
- **Tagesspiegel Interaktiv / Innovation Lab** – https://www.tagesspiegel.de/interaktiv/ – **[erreichbar]**. Einzelprojekte, Schwerpunkt Berlin.
- **Prognos Zukunftsatlas** – prognos.com gesperrt (403), **[nicht geprüft]**; im Handelsblatt-Archiv liegt das Ranking 2022 aller 400 Kreise (https://www.handelsblatt.com/zukunftsatlas , **[geprüft]**). Ein Ranking mit eigenem Index, erscheint alle paar Jahre; keine Live-Daten, keine offene API.
- **ImmoScout24** – atlas.immobilienscout24.de leitet auf https://www.immobilienscout24.de/immobilienpreise um – **[geprüft]** (Weiterleitung). Preise bis zur Straße, aber Angebotsdaten des Portals, keine offenen Daten.
- **Wohnlagenkarte** – https://www.wohnlagenkarte.de/ – **[erreichbar]**, Betreiber und Umfang nicht gelesen.
- **Nexiga** (https://nexiga.com/), **Targomo** (https://www.targomo.com/) – **[erreichbar]**. Geomarketing und Standortanalyse für Firmenkunden, kostenpflichtig. Technisch am nächsten an "alles zu dieser Koordinate", aber nicht offen und nicht für die Allgemeinheit.
- **Kontextlab** – https://www.kontextlab.com/ – **[geprüft]**. Wissenslandkarten (Themenzusammenhänge), keine Geodaten. Nicht einschlägig.
- **Wegweiser Kommune (Bertelsmann Stiftung)** – https://www.wegweiser-kommune.de/ – **[erreichbar]**. Indikatoren und Prognosen je Kommune (Vorwissen); nur Statistik.

### Offene und Community-Projekte

- **HamburgUnderground3D** – https://github.com/vulevu228/HamburgUnderground3D , Karte https://vulevu228.github.io/HamburgUnderground3D/ – **[geprüft]** (README gelesen, Seite antwortet). U-Bahn, S-Bahn, AKN in 3D unter der Straße, dazu das amtliche LoD2-Modell; MapLibre mit eigenen WebGL-Ebenen. Die Live-Züge fehlen öffentlich, weil die Geofox-Bedingungen die Weitergabe ohne Zustimmung der HOCHBAHN verbieten. Das bestätigt die Projektregel zu hvv-Echtzeitdaten.
- **Mini Tokyo 3D** – https://minitokyo3d.com/ – **[erreichbar]**. Vorbild für "lebende Stadt in 3D" mit Zügen in Echtzeit, MIT-Lizenz. Ein deutsches Gegenstück wurde nicht gefunden; "Moving Hamburg" (in Suchtreffern genannt) war unter den vermuteten Adressen nicht erreichbar, **[nicht geprüft]**.
- **geOps / TRAVIC** – https://mobility.portal.geops.io/ , https://travic.app/ – **[geprüft]** bzw. **[erreichbar]**. Fahrzeuge des Nahverkehrs weltweit, aus Fahrplan oder Echtzeit berechnet. Nur Verkehr, 2D.
- **Streets GL** (https://streets.gl/), **F4map** (https://demo.f4map.com/), **OSM Buildings** (https://osmbuildings.org/) – **[erreichbar]**. Weltweite 3D-Gebäude aus OpenStreetMap, teils mit Sonnenstand und Schatten. Schöner als das Projekt, aber ohne Statistik und Live-Daten und ohne amtliche Höhen.
- **Open Infrastructure Map** (https://openinframap.org/), **OpenRailwayMap** (https://www.openrailwaymap.org/) – **[erreichbar]**. Die Quellen für Leitungen und Gleise, jeweils als eigene Fachkarte.
- **bund.dev / bundesAPI** – https://bund.dev/ – **[erreichbar]**. Ehrenamtliche Dokumentation der Behörden-Schnittstellen. Keine Karte, keine Bündelung.
- **Datenguide** – https://datengui.de/ – **[geprüft]**. 2018 bis 2023, Regionalstatistik je Ort mit GraphQL-API; API im Juni 2024 abgeschaltet, Code archiviert.
- **Deutschland123** – https://deutschland123.de/ – **[geprüft]**. "Statistik zu jedem Ort in Deutschland", nach 9 Jahren "ruht bis auf weiteres" (Erhardt & Kellner, Stand 2024).
- **Klimadashboard** – https://klimadashboard.de/ – **[geprüft]**. Gemeinnützig; "Finde deine Region", Live-Anteil erneuerbarer Strom, Emissionen, Temperatur. Das beste Beispiel für eine laienfreundliche Verbindung aus Regionaldaten und Live-Werten, aber nur Klima und ohne Karte bis zum Haus.
- **Deutschland in Daten** – https://www.deutschland-in-daten.de/ – **[erreichbar]**. Historische Zeitreihen; laut einem Suchtreffer auch Kreiskarten. Kein Live, kein 3D.
- **Code for Germany** – https://codefor.de/projekte/ – **[geprüft]**. Viele Einzelprojekte, alle Open Source; kein bundesweiter Zwilling darunter gefunden.
- **sensor.community** (https://sensor.community/), **openSenseMap** (https://opensensemap.org/) – **[erreichbar]**. Bürger-Sensoren für Luft und Wetter als Karte mit API.
- **Electricity Maps** – https://www.electricitymaps.com/ – **[erreichbar]**. Strommix live je Land, kommerziell mit kostenloser Karte.
- **GitHub-Suche** nach "digital twin germany" und "digitaler zwilling": nur Einzelstädte und Fremdthemen (zum Beispiel "Digitaler Zwilling von Cuxhaven im Browser"), kein bundesweites Projekt.

## Was die Befunde für das Projekt heißen

- Die Aussage "das gibt es noch nicht" stimmt nur für die Verbindung. Wer sie nach außen verwendet, sollte Deutschlandatlas, Zensus-Atlas, Unfallatlas und Geoportal Hamburg kennen und nennen.
- Solange die Statistik nur je Kreis vorliegt, ist das Lagebild bei Zensus und Unfällen gröber als die amtlichen Karten. Die im Projekt schon geplanten Schritte (Zensus-Gitter, Unfall-Punktdaten aus dem Unfallatlas) schließen genau diese Lücke.
- Amtliche LoD2-Gebäude gibt es bundesweit (LoD2-DE, Länderportale, basemap.de 3D). "3D nur für Hamburg" ist eine Grenze des Projekts, keine der Datenlage.
- Das Alleinstellungsmerkmal mit dem geringsten Wettbewerb ist die Schnittstelle `v1/punkt` und `v1/kreis`. Dafür wurde kein offenes Gegenstück gefunden; die nächsten Anbieter (Targomo, Nexiga) sind kostenpflichtig.
- Zwei Vorgänger in der Nische (Datenguide, Deutschland123) sind am Dauerbetrieb gescheitert, nicht an der Idee.

## Nicht geprüft oder offen

- INKAR (TLS-Fehler), Zeit Online, Prognos, GitHub-Webseiten, geoportal.muenchen.de: aus der Sitzung nicht lesbar.
- Geo-Online Hamburg, Zensus-Atlas, Unfallatlas, Regionalatlas, basemap.de-Viewer, Geoportal.de, Wohnlagenkarte: erreichbar, aber als JavaScript-Anwendung nicht lesbar; Funktionsumfang aus Suchtreffern und Vorwissen.
- Ob der basemap.de-Viewer heute 3D-Gebäude bundesweit zeigt.
- Ob der Digitale Zwilling Deutschland nach Projektende (Dezember 2026) öffentlich wird.
- Ob es deutschsprachige Hobbyprojekte gibt, die die Suche nicht gefunden hat.
