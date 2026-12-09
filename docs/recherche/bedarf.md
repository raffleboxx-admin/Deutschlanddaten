# Wer braucht orts- und adressbezogene Daten über Deutschland, wofür, und was kostet das heute?

Stand: 9. Dezember 2026. Recherche aus einer Cloud-Sitzung (Websuche über eine US-Suchmaschine, Abruf einzelner Seiten). Nur Recherche, keine Änderungen am Code. Ergänzt `quellen.md` (welche Daten es gibt) und `vergleich.md` (welche Angebote es gibt) um die Frage nach dem Bedarf.

## Lesehinweise

Jede Tatsachenbehauptung trägt eine Kennung:

- **[A]** Seite heute abgerufen und gelesen, URL steht dabei. Geprüft ist, dass die Seite das sagt, nicht, dass es stimmt.
- **[S]** Nur aus der Trefferzusammenfassung der Suchmaschine, die Seite selbst wurde nicht geöffnet. URL steht dabei. Schwächer als [A], vor Verwendung nachlesen.
- **[V]** Vorwissen (Wissensstand Mitte 2026), heute nicht geprüft.
- **[E]** Eigene Einschätzung oder Schlussfolgerung, keine Quelle.

Grenzen dieser Recherche:

- Preise von Nexiga, infas 360, PriceHubble, on-geo, GeoMap, K.A.R.L., Munich Re Location Risk Intelligence, Climate-X und NielsenIQ/GfK wurden gesucht und **nicht gefunden**. Diese Anbieter veröffentlichen keine Preislisten oder die Suche hat sie nicht erreicht. Es stehen deshalb nur dort Preise, wo eine Seite sie nannte.
- Nutzerzahlen des GDV-Hochwasser-Checks, der Solarkataster, des Naturgefahrenportals und des Zensus-Atlas wurden gesucht und nicht gefunden.
- Suchinteresse (Google Trends o. ä.) ließ sich aus dieser Sitzung nicht abfragen. Dazu steht hier nichts.
- Nicht erreichbar: versicherungsbote.de (403), group.dhl.com (503), `hwk_srg_FAQ.pdf` beim BKG (404), Statista (nur Vorschau ohne Zahl).
- Die Ranglisten in Abschnitt 4 sind eine Einschätzung [E] auf Grundlage der Belege, keine Messung.

---

## Kurzfassung

1. Die am besten belegte Nachfrage in der Breite betrifft **Naturgefahren am eigenen Haus** (Hochwasser, Starkregen): 41 % der Wohngebäude sind ohne Elementarschutz, eine Pflicht- oder Standardlösung wird gerade gesetzlich vorbereitet, Versicherer und Behörden betreiben mehrere Adress-Checks. Zugleich gibt es vom BKG eine amtliche Starkregenkarte in 1 m Auflösung für 14 Länder (als Kartendienst; die Lizenz, laut Suchtreffer Datenlizenz Deutschland Namensnennung 2.0, wurde heute nicht selbst gelesen). Das ist die Stelle, an der hoher Nutzen und offene Daten zusammenfallen.
2. Bei der Wohnungs- und Haussuche entscheiden laut Umfragen Preis und Lage; Lärm ist ein Ausschlusskriterium. Für Preise fehlen offene kleinräumige Daten (außer Zensus-Mieten 2022 und Bodenrichtwerten je Land), für Lärm und Erreichbarkeit gibt es sie.
3. Firmen zahlen heute vor allem für drei Dinge: (a) **Daten je Gebäude und Adresse** (Baujahr, Nutzung, Haushalte, Kaufkraft), (b) **Risiko-Scores je Adresse** für Kredit, Versicherung und Taxonomie-Berichte, (c) **Erreichbarkeit und Einzugsgebiete**. Bei (a) ist die offene Datenlage am schwächsten (Hauskoordinaten und Hausumringe bundesweit kostenpflichtig, kein offenes Energieausweis-Register), bei (b) und (c) am besten.
4. Veröffentlichte Preise liegen in zwei Größenordnungen: Einzelabfragen für Makler und Private bei rund 20 bis 60 Euro je Bewertung; Programmierschnittstellen bei rund 0,15 bis 2 Euro je 1.000 Abfragen (Targomo). Datenlizenzen der Geomarketing-Anbieter haben keine öffentlichen Preise.
5. Rechtlich ist seit 20. November 2026 die **Anschrift als Merkmal in Bonitäts-Scores verboten** (§ 37a BDSG). Ein Lagebild darf deshalb Orte und Gebäude beschreiben, aber keine Aussage über die Zahlungsfähigkeit oder Verlässlichkeit der dort wohnenden Menschen nahelegen. Für adressgenaue Sachdaten nennt der Behördenleitfaden des Bundes vier Schwellen (u. a. 100-m-Raster, mindestens vier Haushalte), unterhalb derer genauer geprüft werden muss.

---

## 1. und 2. Nutzergruppen: Fragen, Datenbedarf, heutige Anbieter

Spalten je Gruppe: konkrete Fragen; Daten; räumliche Feinheit; Aktualität; wer liefert heute, zu welchem Preis.

### 1.1 Wohnungssuchende und Umziehende

- **Umfang**: Laut Umzugsstudie der Deutschen Post Adress ziehen jährlich mehr als 8 Millionen Menschen um, rund 10 % der Bevölkerung; 47 % der Umzüge bleiben in der eigenen Gemeinde. [S] https://group.dhl.com/de/presse/pressemitteilungen/2024/deutsche-post-adress-analysiert-umzuege.html (Seite heute 503). ImmoScout24 nennt rund 19 Millionen Nutzer im Monat. [S] https://www.immobilienscout24.de/unternehmen/immobilienscout24.html
- **Fragen**: Was kostet Wohnen hier im Vergleich zur Nachbarschaft? Wie laut ist es? Wie lange brauche ich zur Arbeit, zur Kita, zur Schule, zum Arzt, zum Supermarkt? Wie oft fährt der Bus? Gibt es Glasfaser und Mobilfunk? Wie ist die Luft, wie heiß wird es im Sommer? Ist die Gegend sicher?
- **Belege für die Kriterien**: Mietsuchende nennen den Mietpreis (80 %) vor der Lage; Kaufinteressierte Lage (72 %), Kaufpreis (69 %), Qualität (56 %); rund ein Drittel zählt den energetischen Zustand zu den drei wichtigsten Merkmalen (Innofact für ImmoScout24, 1.007 Befragte, Oktober 2021). [A] https://www.immobilienscout24.de/unternehmen/news-medien/news/default-title/energetische-zustand-bei-der-immobilienwahl-wird-immer-wichtiger/ Ausschlusskriterien: zu hoher Preis 43 %, problematische Nachbarschaft 28 %, Lärm durch große Straßen 25 %; 63 % wollen höchstens 30 Minuten Arbeitsweg (Innofact, 1.000 Befragte, März 2020). [A] https://www.immobilienscout24.de/unternehmen/news-medien/news/default-title/hohe-preise-schwierige-nachbarn-und-laerm-sind-absolute-ausschlusskriterien-fuer-mieter-und-kaeufer-bei-der-immobilienwahl/ Eine Umfrage, die Sicherheit und Nahverkehr mit Prozentwerten ausweist, wurde nicht gefunden.
- **Feinheit**: Straße bis 100 m (Lärm, Erreichbarkeit, Netz), Quartier (Miete), Kreis reicht nicht.
- **Aktualität**: Mieten jährlich oder besser; Lärm alle fünf Jahre (EU-Kartierung) [V]; Fahrplan wöchentlich; Live-Werte sind hier Beiwerk.
- **Heute**: Immobilienportale (Angebotspreise, Lage-Infos, für Suchende kostenlos, Daten nicht offen) [V]; Mietspiegel der Städte [V]; amtliche Fachkarten einzeln (siehe `vergleich.md`). Ein Angebot, das diese Fragen an einer Adresse zusammen beantwortet, wurde nicht gefunden [E, gestützt auf `vergleich.md`].

### 1.2 Hauskäufer und Eigentümer (Klima, Hochwasser, Starkregen, Wärmeplanung, Solar)

- **Fragen**: Liegt das Haus im Überschwemmungsgebiet oder in einer Starkregen-Senke? Bekomme ich Elementarschutz, und zu welchem Preis? Kommt Fernwärme in meine Straße, oder muss ich selbst eine Heizung planen? Lohnt Photovoltaik auf diesem Dach? Was ist das Grundstück wert (Bodenrichtwert)? Welche Lärm- und Altlasten gibt es?
- **Daten**: Hochwassergefahrenkarten (HQ häufig/100/extrem), Starkregen-Überflutungstiefe, Versicherungs-Gefährdungsklasse, Wärmeplan-Gebiete (Wärmenetz / dezentral / Prüfgebiet), Solarpotenzial je Dachfläche, Bodenrichtwert, Baujahr und Heizungsart der Umgebung.
- **Feinheit**: Gebäude bzw. Grundstück. Starkregen braucht 1 m bis 5 m.
- **Aktualität**: Gefahrenkarten alle sechs Jahre (EU-Richtlinie) [V]; Wärmepläne einmalig mit Fortschreibung; Bodenrichtwerte jährlich oder zweijährlich.
- **Heute kostenlos**: Hochwasser-Check des GDV (adressgenau, Starkregen und Flusshochwasser, zeigt aber ausdrücklich nicht die ZÜRS-Klasse; Quellen: Gefahrenkarten der Länder, DWD-Regenmengen, Berechnungen des Büros IAWG). [A] https://www.dieversicherer.de/versicherer/wohnen/hochwassercheck — BBSR-Werkzeug „GIS-ImmoRisk Naturgefahren“ (mit DWD und KIT entwickelt, für Eigentümer, Wohnungswirtschaft, Private). [A] https://www.haufe.de/immobilien/wirtschaft-politik/extremwetter-bbsr-webtool-beurteilt-risiken-fuer-immobilien_84342_504408.html — Standortauskunft Wassergefahren in Bayern [S] https://www.lfu.bayern.de/wasser/hw_ue_gebiete/hwgefahr_pruefen/index.htm — Solarkataster der Länder, z. B. NRW seit Ende 2018 [S] https://www.energieatlas.nrw.de/ — BORIS-D [V].
- **Heute kostenpflichtig**: Bodenrichtwert-Auskünfte in einigen Ländern: München 30 Euro je Bodenrichtwert, Kartenauszug 15 Euro zusätzlich [S] https://stadt.muenchen.de/service/info/bewertungsamt-geschaeftsstelle-des-gutachterausschusses-bodenrichtwertauskunft/1075224/ ; Bayern Dauerauskunft je Bezugszeitraum 600 Euro (Gebührenliste Stand 2021) [S] https://www.geodaten.bayern.de/bayernatlas/custom/content/bodenrichtwerte/gebuehrenliste_gaa.pdf ; Rheinland-Pfalz Premiumzugang 121 Euro je Gebiet und Zeitraum (Anleitung 2024) [S] https://geoshop.rlp.de/files/anpassungen/dokumente/Bedienungsanleitung_BORIS_2024.pdf . Berlin ist kostenlos [S] https://www.berlin.de/gutachterausschuss/marktinformationen/bodenrichtwerte/ . Immobilien-Kurzberichte für Private: Immoki 29,90 Euro je Bericht. [A, Drittquelle] https://hackceleration.com/de/labs/vergleich/immobilienbewertung-software-makler

### 1.3 Makler, Immobilienportale, Bewerter

- **Fragen**: Was ist das Objekt wert? Wie begründe ich den Preis gegenüber dem Eigentümer (Lagebericht im Exposé)? Wie gut ist die Mikrolage (Lärm, Versorgung, ÖPNV, Naturgefahr)? Welche Vergleichspreise gibt es?
- **Daten**: Kauf- und Mietpreise (Transaktionen oder Angebote), Bodenrichtwerte, Lagemerkmale je Adresse, Gebäudemerkmale, Naturgefahren, Altlasten, Flurkarte.
- **Feinheit**: Adresse. **Aktualität**: Preise quartalsweise, Rest jährlich.
- **Anbieter und veröffentlichte Preise** (alle aus einer Vergleichsseite von 2026, netto, vor Verwendung beim Anbieter prüfen) [A, Drittquelle] https://hackceleration.com/de/labs/vergleich/immobilienbewertung-software-makler :
  - Sprengnetter: 66 Euro im Monat für 2 Bewertungen (33 Euro je Stück), 149 Euro für 5 (29,80 Euro), per Coins 57,40 Euro je Value-Bewertung; Datenbasis laut Anbieter über 2,9 Mio. echte Kaufpreise.
  - PriceHubble: Preis auf Anfrage.
  - on-geo Lora Maklerbewertung: Abrechnung je Nutzung, Preis je Bewertung auf Anfrage; liefert Grundstückswerte, Vergleichsmieten, Karten, Grundbuchauszug, Altlastenauskunft.
  - KIM: 30 Euro im Monat für 30 Bewertungen (jährliche Zahlung); onpreo: 97 Euro je Nutzer und Monat mit 5 Bewertungen; Grundly: 19 Euro im Monat; onOffice enterprise pro: 79 Euro je Nutzer und Monat.
  - GeoMap (Real Estate Pilot): über 30 Millionen bereinigte Inserate, Preis auf Anfrage. [S] https://omr.com/de/reviews/product/geomap/pricing
- **Befund**: Der Markt zahlt je Bewertung zweistellige Eurobeträge. Der wertbestimmende Teil sind Preisdaten, die nicht offen sind; Lage- und Gefahrenmerkmale sind Beigabe. [E]

### 1.4 Versicherer (Elementarschaden, ZÜRS)

- **Fragen**: In welcher Gefährdungsklasse liegt die Adresse? Zeichne ich das Risiko, zu welchem Beitrag, mit welchem Selbstbehalt? Wie hoch ist die Anhäufung im Bestand entlang eines Flusses? Nach einem Ereignis: welche Verträge sind betroffen?
- **Daten**: Überschwemmungsflächen nach Wiederkehrzeit, Starkregen-Topografie, Gebäudemerkmale (Keller, Baujahr, Wert), Live-Pegel und Niederschlag für das Schadenmanagement.
- **Feinheit**: Adresse/Gebäude. **Aktualität**: Zonierung jährlich (GDV aktualisiert die Adressdaten jährlich [S] https://www.dieversicherer.de/versicherer/wohnen/hochwassercheck ), Ereignisdaten live.
- **Heute**: ZÜRS Geo des GDV, nur für Versicherer; Einstufung ist eine unverbindliche Empfehlung. Vier Hochwasserklassen, drei Starkregenklassen. [A/S] https://www.dieversicherer.de/versicherer/wohnen/hochwassercheck Verteilung 2025: 92,4 % der Adressen in Hochwasserklasse 1, 0,4 % in Klasse 4. [S] https://www.gdv.de/resource/blob/14582/2bf9a993dd8d7ed34ea20da557c4dc82/zuers-geo-gefaehrdungsklassen-grafik-data.pdf Starkregen: knapp 12 % der Adressen in der höchsten Klasse, rund 66 % in der mittleren; Basis über 22 Mio. Adressen. [S] https://www.check24.de/elementarversicherung/lexikon/starkregen-gefaehrdungsklassen Weitere Modelle: K.A.R.L. (Köln.Assekuranz, ERGO-Tochter), Munich Re. Preise nicht gefunden.
- **Marktlage**: Ende 2025 rund 59 % der Wohngebäude mit Elementarschutz, 41 % ohne; NRW von 47 % (2020) auf 65 %. [A] https://www.cash-online.de/a/ahrtalflut-versicherungsdichte-steigt-doch-streit-um-pflichtschutz-bleibt-ungeloest-722517/ BMJV und BMF haben am 21. Oktober 2026 ein Diskussionspapier zur Ausweitung des Elementarschutzes veröffentlicht, Gesetzentwurf frühestens im ersten Quartal 2027. [S] https://blogs.pwc.de/de/insurance-news/article/257480/elementarschutz-soll-zum-marktstandard-werden-was-die-neuen-eckpunkte-fuer-versicherer-und-vermittler-bedeuten/
- **Befund**: Große Versicherer sind über den GDV versorgt und kein naheliegender Kunde. Lücke eher bei Vermittlern, Vergleichsportalen, kleinen Versicherern und bei Eigentümern, die vor dem Antrag wissen wollen, woran sie sind. [E]

### 1.5 Banken (Beleihung, ESG- und Klimarisiko)

- **Fragen**: Wie stark ist die Sicherheit physischen Klimarisiken ausgesetzt (heute und in Szenarien)? Welche Energieeffizienzklasse hat das Gebäude? Wie berichte ich das für den ganzen Kreditbestand (Säule 3, Taxonomie)? Stimmt der Beleihungswert?
- **Regelwerk**: EBA-Leitlinien zum Management von ESG-Risiken (EBA/GL/2025/01) gelten seit 11. Januar 2026 für größere Institute; Leitlinien zur Umwelt-Szenarioanalyse ab 1. Januar 2027. [S] https://www.eba.europa.eu/sites/default/files/2025-04/fb22982a-d69d-42cc-9d62-1023497ad58a/Guidelines%20on%20the%20management%20of%20ESG%20risks%20%28EBA%20GL%202025%2001%29_DE_COR.pdf und https://blogs.pwc.de/de/sustainability/article/251637/eba-guidelines-on-environmental-scenario-analysis-was-banken-jetzt-wissen-und-tun-muessen/ Klimarisiko- und Vulnerabilitätsanalyse nach EU-Taxonomie: Anlage A zu Anhang 1 der Delegierten Verordnung 2021/2139; das UBA hat dazu Empfehlungen veröffentlicht. [S] https://www.umweltbundesamt.de/publikationen/durchfuehrung-einer-robusten-klimarisiko
- **Datenlücke**: Laut EBA-Dashboard stützen sich Banken bei der Energieeffizienz von Immobiliensicherheiten weiter teils auf Schätzwerte; der Anteil ist seit Dezember 2023 um rund 10 Prozentpunkte gesunken. Bei physischen Risiken streuen die gemeldeten Anteile zwischen unter 10 % und über 55 % je Land, auch wegen unterschiedlicher Methoden. [S] https://www.eba.europa.eu/publications-and-media/press-releases/eba-esg-risk-dashboard-shows-stable-climate-risk-exposures-and-continued-improvements-data-quality
- **Daten**: Naturgefahr je Adresse für ganze Bestände (Sammelabfrage), Klimaszenarien, Baujahr, Heizungsart, Energieklasse, Bodenrichtwert.
- **Feinheit**: Adresse; für eine erste Durchsicht genügt die Postleitzahl (K.A.R.L. wird je fünfstelliger PLZ ausgewertet [S] https://www.experten.de/id/4947733/Sturm-Starkregen-Hitze-Klimarisikoindex-macht-regionale-Verwundbarkeit-sichtbar/index.pdf ).
- **Heute**: vdpResearch mit Online-Zugang zu K.A.R.L. für die Kreditwirtschaft (Hochwasser, Sturmflut, Sturm, Hagel, Starkregen, Tornado, Erdbeben u. a.) [S] https://www.hypzert.de/en/node/864 ; Munich Re Location Risk Intelligence (Abos Business/Corporate/Enterprise, dazu Guthaben-Modell „On-Demand“, REST-API in der höchsten Stufe) [S] https://www.munichre.com/rmp/de/products/location-risk-intelligence.html ; on-geo mit Nutzungsrechten an der DLR-Starkregenzonierung für die Kreditwirtschaft [S] https://www.dlr.de/de/eoc/aktuelles/nachrichten/2017/klarheit-bei-risikobewertung-eoc-starkregenzonierung-operationell-im-einsatz ; PwC Climate Excellence [S]. **Preise bei keinem gefunden.**
- **Befund**: Die Pflicht ist neu, die Methoden sind uneinheitlich, die Anbieter sind teuer oder intransparent. Eine nachvollziehbare, offen dokumentierte Erstbewertung aus amtlichen Karten mit Quelle und Stand je Wert träfe genau die Nachweispflicht. Gerade kleinere Institute (Sparkassen, Genossenschaftsbanken) sind preisempfindlich. [E]

### 1.6 Einzelhandel und Franchise (Standortanalyse)

- **Fragen**: Wie viele Menschen mit welcher Kaufkraft erreiche ich in 5, 10, 15 Minuten? Wo sitzen Wettbewerber? Wo fehlt noch eine Filiale, welche Filiale nimmt welcher Umsatz weg?
- **Daten**: Einwohner, Haushalte, Alter, Kaufkraft/Einkommen kleinräumig; Passantenfrequenz; Wettbewerber-Standorte; Fahr- und Gehzeit-Einzugsgebiete.
- **Feinheit**: 100 m bis Straßenabschnitt. **Aktualität**: jährlich.
- **Heute**: NielsenIQ/GfK Kaufkraft (bis Straßenabschnitt, Webshop, Preise in der Suche nicht gefunden) [S] https://nielseniq.com/global/de/products/geodata-market-data/ ; Nexiga (Markt- und Geodaten, GIS als Dienst; Branchen Immobilien, Energie, Logistik, Telekommunikation, Finanzen, Handel; keine Preise auf der Seite) [A] https://nexiga.com/ ; infas 360 (Adressen und Gebäude, Soziodemografie, Kaufkraft, Energie und Wärme; keine Preise) [A] https://www.infas360.de/ ; Michael Bauer Research [S]. Targomo: Programmierschnittstelle mit veröffentlichter Staffel, 300 Euro Freikontingent im Monat, je 1.000 Abfragen 0,30 bis 0,10 Euro (Karten, Statistik-Ebenen), 1,50 bis 0,50 Euro (Fahrzeiten, Isochronen), 2,00 bis 1,00 Euro (Statistik im Einzugsgebiet, Standortbewertung); Ergebnisse dürfen nicht dauerhaft gespeichert werden. [A] http://www.targomo.com/developers/pricing/ Die Fachanwendung TargomoLOOP wird von einem Verzeichnis mit 800 Euro im Monat (Basic) geführt, vom Anbieter nicht bestätigt. [S] https://www.softwareworld.co/software/targomoloop-reviews/
- **Offene Lücke**: Einkommen/Kaufkraft unterhalb der Gemeinde gibt es amtlich nicht. Zensus 2022 liefert im 100-m-Gitter Einwohner, Alter, Haushalte, Miete, Eigentum, aber kein Einkommen. [V]

### 1.7 Logistik

- **Fragen**: Wo liegt ein Lager mit guter Anbindung, verfügbaren Arbeitskräften und Fläche? Welche Strecken sind gesperrt oder lastbeschränkt? Wie verteile ich Zustellgebiete?
- **Beleg**: 59 % der befragten deutschen Logistikdienstleister nutzen ortsbezogene Daten, vor allem für Echtzeit-Verfolgung und Routenoptimierung (44 %); YouGov für Here Technologies, 300 Befragte in Deutschland, Großbritannien und den USA, Artikel vom Februar 2024. Herstellerstudie. [A] https://logistik-heute.de/news/digitalisierung-logistik-laesst-potenzial-ortsbezogener-daten-liegen-85969.html
- **Daten**: Straßennetz mit Beschränkungen, Baustellen und Sperrungen live, Fahrzeiten, Arbeitsmarkt je Kreis, Gewerbeflächen, Zustelladressen und Haushalte je Gebiet.
- **Feinheit**: Straße/Adresse; Arbeitsmarkt je Kreis oder Gemeinde. **Aktualität**: Verkehr live, Rest jährlich.
- **Heute**: Kartendienste (Here, TomTom, PTV) [V]; PTV verlangt für Adresspunkte gesonderte Lizenzen nach Preisliste [S] https://www.ptvgroup.com/en/geodatenlizenzvereinbarung__de_ ; Nexiga nennt Tourenplanung (DPD) als Referenz [A] https://nexiga.com/ . Preise nicht gefunden.
- **Befund**: Kernbedarf ist Routing in Echtzeit, das ein Lagebild nicht leistet. Nutzbar wären Standortvergleich (Arbeitsmarkt, Autobahnnähe, Baustellenlage) und Gebietsstatistik. Nachrangig. [E]

### 1.8 Energie (PV, Wind, Ladeinfrastruktur, Netzanschluss, Wärme)

- **Fragen**: Wo ist eine Fläche für PV oder Wind zulässig (Schutzgebiete, Abstände, Bodenqualität)? Wo ist Netzanschlusskapazität frei, wie weit ist das nächste Umspannwerk? Wo fehlen Ladepunkte im Verhältnis zu Fahrzeugen und Verkehr? Welche Dächer und Quartiere lohnen sich für Vertrieb (Solar, Wärmepumpe, Fernwärme)? Für Stadtwerke: Wärmebedarf je Gebäude und Straße.
- **Daten**: Marktstammdatenregister, Leitungs- und Umspannwerkslage, Netzkapazität, Flurstücke und Eigentum, Schutzgebiete, Gelände, Solarpotenzial, Ladesäulenregister, Kfz-Bestand, Verkehrsmengen, Gebäude mit Baujahr, Fläche und Heizungsart.
- **Feinheit**: Flurstück/Gebäude; Netz je Umspannwerk. **Aktualität**: Register täglich bis monatlich, Rest jährlich.
- **Belege**: 2025 wurden 16,4 GW Photovoltaik zugebaut, knapp die Hälfte auf Dächern; rund 430.000 Steckersolargeräte wurden 2025 registriert. [S] https://bundesnetzagentur.de/SharedDocs/Pressemitteilungen/DE/2026/20260108_EEG.html Wärmeplanung: zum 30. Juni 2026 hatten 2.836 Gemeinden (26 %) einen abgeschlossenen Wärmeplan, 4.419 weitere arbeiten daran; 56 % der Bevölkerung leben in Kommunen mit fertigem Plan; 72 von 83 Großstädten hielten die Frist; nur 1.217 Pläne sind öffentlich verfügbar; kleinere Kommunen haben Zeit bis 30. Juni 2028 (BBSR-Halbjahresbericht). [A] https://www.pv-magazine.de/unternehmensmeldungen/mehr-als-die-haelfte-der-bevoelkerung-lebt-in-kommunen-mit-abgeschlossenem-waermeplan/ Ladeinfrastruktur: Das FlächenTOOL der Nationalen Leitstelle listet rund 3.000 Liegenschaften und gut 180 Investorenprofile, über 400 Flächen wurden vermittelt. [A] https://www.electrive.net/2026/12/05/grundstueckseigner-trifft-cpo-flaechentool-meldet-400-erfolgreiche-matches/ Netzanschluss: Ein „Netzanschlusspaket“ (Entwurf 2026) sieht eine geografische Karte freier Anschlusskapazität der Verteilnetzbetreiber (§ 17c EnWG-E), eine unverbindliche Anschlussauskunft und digitale Portale vor; ob es beschlossen ist, wurde nicht geklärt. [S] https://dserver.bundestag.de/btd/21/078/2107866.pdf
- **Heute**: Nexiga und infas 360 werben ausdrücklich mit kommunaler Wärmeplanung und Gebäudedaten [A] https://nexiga.com/ , https://www.infas360.de/ ; Nexiga meldete im Februar 2026 „Wärmebedarf aller Gebäude in Deutschland“ [S] https://www.konii.de/news/tag/nexiga/ ; StandortTOOL und FlächenTOOL des Bundes (kostenlos) [S] https://nationale-leitstelle.de/en/tools-analysen/toolbox/ . Preise nicht gefunden.
- **Befund**: Hoher Bedarf mit Frist (Wärmeplanung bis 2028 in rund 8.000 kleineren Gemeinden) und guter offener Grundlage (Zensus-Gitter mit Heizungsart und Baujahr, LoD2, MaStR). Netzanschlusskapazität ist die meistgesuchte und am wenigsten offene Größe. [E]

### 1.9 Telekommunikation

- **Fragen**: Wo lohnt Glasfaserausbau (Adressen, Wohneinheiten, vorhandene Versorgung, Wettbewerber)? Wo sind Funklöcher, wo Standorte für Masten?
- **Daten**: Adressen mit Wohneinheiten und Gebäudetyp, bestehende Versorgung je Adresse, Trassen, Gelände und Gebäudehöhen (Funkausbreitung).
- **Feinheit**: Adresse/Gebäude. **Aktualität**: halbjährlich.
- **Belege**: Die Funkloch-App der Bundesnetzagentur lieferte rund 250 Mio. Messpunkte von rund 300.000 Nutzern (2023 bis 2024). [A] https://www.bundesnetzagentur.de/SharedDocs/Pressemitteilungen/DE/2025/20250205_funkloch.html Breitbandmessung 2024/25: 184.452 Festnetz- und 766.838 Mobilfunkmessungen. [S] https://bundesnetzagentur.de/SharedDocs/Pressemitteilungen/DE/2026/20260618_Breitbandmessung.html Das belegt Interesse der Verbraucher an der Versorgung am eigenen Ort.
- **Heute**: Amtliche Hauskoordinaten und Hausumringe bundesweit nur gegen Entgelt über die Zentrale Stelle der Länder bzw. das BKG; die Lizenz untersagt das Herausziehen postalischer Adressen über die erlaubte Nutzung hinaus. [S] https://sg.geodatenzentrum.de/web_public/gdz/lizenz/deu/nutzungsbedingungen_hk-de.pdf Ein Bescheid von 2015 nannte 100.000 Euro je Datensatz für 1 bis 5 Arbeitsplätze (alt, nicht übertragbar). [S] https://media.frag-den-staat.de/files/foi/25284/2015_03_30_Bescheid_Beckedahl_geschwaerzt.pdf Nexiga und infas 360 nennen Breitbandausbau als Anwendungsfall. [A]
- **Befund**: Netzbetreiber kaufen Adress- und Gebäudedaten, die ein offenes Projekt bundesweit nicht ersetzen kann. Für die Öffentlichkeit dagegen ist „Welches Netz gibt es an dieser Adresse“ eine einfache, gefragte Auskunft. [E]

### 1.10 Kommunen und Planungsbüros

- **Fragen**: Wärmeplanung (Bestand, Bedarf, Eignungsgebiete), Klimaanpassung (Hitze, Starkregen, Verwundbarkeit), Schul- und Kitabedarf, Nahversorgung, Lärmaktionsplanung, Förderanträge mit Kennzahlen, Vergleich mit Nachbarkommunen.
- **Daten**: alles Kleinräumige zum eigenen Gebiet, dazu Vergleichswerte.
- **Feinheit**: Baublock, 100 m. **Aktualität**: jährlich.
- **Heute**: eigene GIS-Abteilungen in großen Städten; Planungsbüros kaufen bei Nexiga/infas 360 zu (infas 360 nennt Wohnlage-Berechnung für Mietspiegel in Städten ab 50.000 Einwohnern und eine Lärmanalyse für 55 Städte [A] https://www.infas360.de/ ). Kleine Gemeinden haben oft weder GIS noch Personal [V]; eine JLL-Befragung nennt bei kommunalen Klimamanagern fehlende Finanzierung (85 %) und Personalmangel (75 %) als Hemmnis (20 Klimamanager aus 17 Großstädten, kleine Stichprobe). [A] https://www.haufe.de/immobilien/wirtschaft-politik/extremwetter-bbsr-webtool-beurteilt-risiken-fuer-immobilien_84342_504408.html
- **Befund**: Kleine Kommunen sind die Gruppe, bei der ein kostenloses, fertig aufbereitetes Angebot den größten Unterschied macht; zahlungsbereit sind eher die Büros, die für sie arbeiten. [E]

### 1.11 Journalisten und Datenjournalismus

- **Fragen**: Wie steht mein Kreis oder meine Gemeinde im Vergleich da? Wo ist es am schlimmsten, am besten, wie hat es sich entwickelt? Was bedeutet ein bundesweites Thema vor Ort?
- **Belege**: Interviewstudien zu Lokalredaktionen in Deutschland berichten, dass brauchbare Daten auf lokaler Ebene knapp sind, Datenarbeit von einzelnen Personen neben dem Tagesgeschäft getragen wird und der Zugang über Beziehungen zu Behörden läuft (neun Interviews; weitere Studie mit 21 Interviews, CAIS Bochum, Februar 2026). Kleine Stichproben. [S] https://epub.ub.uni-muenchen.de/110898 , https://arxiv.org/html/2602.22887v1 CORRECTIV.Lokal stellt Lokalredaktionen regionalisierte Datensätze kostenlos bereit, was den Bedarf an fertig heruntergebrochenen Daten zeigt. [S] https://correctiv.org/lokal
- **Daten**: Kreis und Gemeinde genügen meist; wichtig sind Zeitreihen, Vergleichbarkeit, Download als Tabelle, klare Quelle und Stand, einbettbare Karte.
- **Aktualität**: so aktuell wie die amtliche Veröffentlichung, mit Datum.
- **Heute**: Regionalstatistik, INKAR, Deutschlandatlas (siehe `vergleich.md`); kostenpflichtig sind Werkzeuge, nicht Daten [V].
- **Befund**: Zahlen wenig, vervielfachen aber die Reichweite. Die vorhandene Schnittstelle `v1/kreis` mit Quelle, Stand und Lizenz ist bereits passend; es fehlen Zeitreihen und Gemeindeebene. [E]

### 1.12 Forschung

- **Fragen**: Zusammenhänge zwischen Wohnumfeld und Gesundheit, Bildung, Preisen, Wahlverhalten; kleinräumige Kontextmerkmale zum Anspielen an Befragungen.
- **Daten**: Gitterdaten 1 km und 100 m, harmonisiert über Jahre, mit sauberer Dokumentation und fester Version zum Zitieren.
- **Heute**: FDZ Ruhr am RWI: RWI-GEO-GRID (sozioökonomische Daten im 1-km-Gitter, rund 220.000 Zellen) für nichtkommerzielle Forschung, im Antragsformular mit 200 Euro zuzüglich Umsatzsteuer geführt; RWI-GEO-RED (Inserate von ImmobilienScout24). [S] https://www.rwi-essen.de/en/research-advice/further/research-data-center-ruhr-fdz/data-sets , https://www.rwi-essen.de/fileadmin/user_upload/RWI/FDZ/Datenantrag_export_neu_DE.pdf
- **Befund**: Forschung braucht keine Karte, sondern versionierte Massendownloads mit DOI. Geringer Aufwand, wenn die Gitterdateien ohnehin erzeugt werden. [E]

### 1.13 Tourismus

- **Fragen**: Wetter, Warnungen, Badewasserqualität, Auslastung von Parkplätzen und Ausflugszielen, Anreise mit Bahn und Bus.
- **Belege**: Die Deutsche Zentrale für Tourismus hat ein Open-Data-Handbuch; die BayernCloud Tourismus bündelt Daten unter CC0/CC BY und nennt Parkplatzauslastung und digitale Besucherlenkung als Anwendungen. [S] https://germany.travel/media/redaktion/ueber_uns_1/nachhaltigkeit_und_digitalisierung/DZT_OpenData_Handbuch_Aktualisierung-Nov2020_WEB.pdf , https://www.ihk-muenchen.de/politik/interessenvertretung/tourismus/bayerncloud-tourismus/
- **Feinheit**: Punkt. **Aktualität**: live.
- **Befund**: Die Branche baut eigene Datenräume. Für das Lagebild nachrangig; die vorhandenen Live-Ebenen decken das Wesentliche ab. [E]

### 1.14 Entwickler (API-Nutzer)

- **Fragen**: Ein Aufruf mit Koordinate oder Adresse, eine Antwort mit allem, was dazu bekannt ist; stabile Felder; klare Lizenz, die Weiterverwendung im eigenen Produkt erlaubt; Massenabfrage.
- **Belege**: Datenguide (GraphQL auf Regionalstatistik) wurde 2024 abgeschaltet, bund.dev dokumentiert Behörden-Schnittstellen nur einzeln (siehe `vergleich.md`). Targomo verlangt für „Statistik im Einzugsgebiet“ bis 2 Euro je 1.000 Abfragen und verbietet dauerhaftes Speichern [A] http://www.targomo.com/developers/pricing/ . Der Bitkom nennt in einer Stellungnahme von September 2026 Datenqualität und Auffindbarkeit als Hauptengpässe offener Verwaltungsdaten. [S] https://www.bitkom.org/sites/main/files/2026-09/bitkom-stellungnahme-weiterentwickelter-rahmen-open-data.pdf
- **Befund**: Entwickler sind die Brücke zu allen Firmengruppen oben: Makler-Software, Vergleichsportale, Bank-Dienstleister binden eine Schnittstelle ein, statt selbst 16 Länderportale anzuzapfen. Entscheidend sind Verlässlichkeit und Lizenzklarheit, nicht die Karte. [E]

---

## 3. Belege für tatsächliche Nachfrage

| Beleg | Zahl | Kennung und Quelle |
|---|---|---|
| Umzüge pro Jahr | über 8 Mio. Menschen, rund 10 % | [S] group.dhl.com (Umzugsstudie 2024, Betreiber von umziehen.de) |
| ImmoScout24 Nutzer im Monat | rund 19 Mio. | [S] immobilienscout24.de/unternehmen |
| Wohngebäude ohne Elementarschutz | rund 41 % (Ende 2025) | [A] cash-online.de (GDV-Zahl) |
| Hausbesitzer ohne umfassenden Schutz laut GDV-Seite | 46 % | [A] dieversicherer.de/…/hochwassercheck |
| Wohngebäude seit 2002 von Starkregen getroffen | „jedes zehnte“ | [A] ebenda |
| Zustimmung zu Pflicht-Elementarschutz | 62 % (Civey für DEVK, Januar 2026, 5.000 Befragte) | [S] autohaus.de |
| Eigentümer, die Klimaschäden für zu unwahrscheinlich halten, um zu investieren | 54 % (YouGov für AXA) | [S] cleanenergywire.org |
| NINA-Warn-App | knapp 14 Mio. Nutzer (Mai 2026, Eigenangabe), 12 Mio. im November 2024 | [S] newstime.joyn.de, mobiflip.de |
| Bekanntheit NINA | 70 % (Bitkom, Frühjahr 2026) | [S] bitkom.org |
| Funkloch-App | rund 300.000 Nutzer, 250 Mio. Messpunkte | [A] bundesnetzagentur.de |
| Steckersolargeräte 2025 neu registriert | rund 430.000 | [S] bundesnetzagentur.de |
| Gemeinden mit fertigem Wärmeplan | 2.836 (26 %), 4.419 in Arbeit | [A] pv-magazine.de (BBSR) |
| FlächenTOOL Ladeinfrastruktur | rund 3.000 Flächen, über 400 Vermittlungen | [A] electrive.net |
| Logistiker, die Ortsdaten nutzen | 59 % | [A] logistik-heute.de (Herstellerstudie) |
| Kaufkriterium Lage | 72 % | [A] immobilienscout24.de (2021) |
| Ausschlusskriterium Straßenlärm | 25 % | [A] immobilienscout24.de (2020) |

Erfolgreiche Produkte als Hinweis auf Bedarf:

- **Adress-Checks zu Naturgefahren** gibt es mehrfach nebeneinander: GDV-Hochwasser-Check (seit 2022 mit Starkregen [S]), BBSR GIS-ImmoRisk, Naturgefahrenportal des DWD (gestartet April 2025, gesetzliche Grundlage vom Dezember 2023 [S] https://www.bundesregierung.de/breg-de/service/archiv-bundesregierung/naturgefahrenportal-gestartet-2341736 ), Länderauskünfte (Bayern). Der GDV bietet seinen Check auch zur Einbindung in fremde Seiten an [S] https://www.dieversicherer.de/versicherer/wohnen/news/hochwasser-check-kostenlos-auf-der-eigenen-website-einbinden-198394 . Dass Staat und Branche parallel investieren, spricht für Bedarf; Nutzerzahlen wurden nicht gefunden.
- **Solarkataster**: landesweit in NRW seit Ende 2018, inzwischen mit Rechnern für Steckersolar, Neubau und Fassaden [S] https://www.energieatlas.nrw.de/ . Zugriffszahl im Newsletter von 2020 genannt, im Treffer abgeschnitten.
- **Kriminalitätsatlas Berlin**: bestand als interaktive Karte seit 2018 für 143 Bezirksregionen; laut Trefferzusammenfassung wurde die interaktive Fassung 2026 eingestellt, die Daten gibt es weiter als Tabelle. Diese Angabe stammt nur aus dem Suchtreffer zum Vorwort-PDF und ist ungeprüft. [S] https://www.berlin.de/polizei/_assets/service/kriminalitaetsatlas-berlin---vorwort.pdf Netzpolitik.org fordert im August 2026, Kriminalitätszahlen kleinräumig zu veröffentlichen, damit Einstufungen als „kriminalitätsbelasteter Ort“ überprüfbar werden. [A] https://netzpolitik.org/2026/kriminalitaetsbelastung-in-berlin-problematisches-herrschaftswissen/
- **Mietspiegel-Rechner**: Mietspiegelpflicht für Städte ab 50.000 Einwohnern [V]; infas 360 verkauft dafür Wohnlage-Berechnungen [A]. Nutzungszahlen nicht gesucht.
- **Gescheiterte Vorgänger** (Datenguide, Deutschland123, siehe `vergleich.md`) zeigen: Nachfrage allein trägt den Betrieb nicht.

Nicht gefunden: eine repräsentative Erhebung, welche ortsbezogenen Auskünfte Bürger am häufigsten suchen; eine Erhebung zum Bedarf von Unternehmen an offenen Geodaten nach Datensatz.

---

## 4. Ranglisten

Beide Listen sind Einschätzungen [E]. Maßstab: Zahl der Betroffenen, Tragweite der Entscheidung, Stärke der Belege oben, und ob offene Daten das tragen. URLs offener Quellen ohne Kennung stammen aus `quellen.md` oder Vorwissen und wurden heute nicht erneut geprüft.

### 4.1 Zehn Funktionen mit dem größten Nutzen für die breite Öffentlichkeit

| Rang | Funktion | Begründung | Offene amtliche Daten | Was fehlt |
|---|---|---|---|---|
| 1 | **Hochwasser und Starkregen an der Adresse** (Überflutungstiefe, Szenario, Erklärung) | Teuerste Einzelentscheidung im Leben, 41 % unversichert, Gesetz in Vorbereitung, mehrere Checks belegen Bedarf | BKG Hinweiskarte Starkregengefahren: 14 Länder, 1 m, zwei Szenarien, WMS, Download „in Planung“ (Dokumentation Stand 25.9.2026) [A] https://sgx.geodatenzentrum.de/web_public/gdz/dokumentation/deu/hwk_srg.pdf ; Hochwassergefahrenkarten über https://geoportal.bafg.de/ und die Länder | Bayern und Baden-Württemberg fehlen in der BKG-Karte (eigene Länderkarten) [A/V]; Download; Versicherungsklasse (ZÜRS) ist nicht offen; Grundwasser, Rückstau |
| 2 | **Wohnkosten im Umfeld** (Miete, Bodenrichtwert, Vergleich mit Stadt und Kreis) | Preis ist Kriterium Nr. 1 (80 % der Mietsuchenden) | Zensus 2022 Nettokaltmiete im 100-m-Gitter https://www.zensus2022.de/ ; Bodenrichtwerte https://www.bodenrichtwerte-boris.de/ | Aktuelle Mieten (Zensus-Stand Mai 2022) [V]; Bodenrichtwerte in Teilen kostenpflichtig oder nur als Ansicht; Kaufpreise gar nicht offen |
| 3 | **Lärm** (Straße, Schiene, Flug als dB-Klasse an der Adresse) | 25 % nennen Straßenlärm als Ausschlusskriterium; bei Besichtigung nicht verlässlich zu beurteilen | Schiene: https://geoportal.eisenbahn-bundesamt.de/ ; Straße und Ballungsräume je Land | Kein bundesweit einheitlicher Download für Straßenlärm; nur Hauptstrecken kartiert |
| 4 | **Alltag zu Fuß und mit dem ÖPNV** (Minuten zu Haltestelle, Supermarkt, Arzt, Apotheke, Kita, Schule; Abfahrten je Stunde) | 63 % wollen höchstens 30 Minuten Arbeitsweg; betrifft jeden Umzug | DELFI-Fahrplan https://download.gtfs.de/germany/free/latest.zip ; OSM (ODbL) | Bundesweite amtliche Schul- und Kitaliste; Arztpraxen nur über OSM oder Kreisquote |
| 5 | **Warnungen und Lage jetzt** (Wetter, Hochwasser, Luft, Bevölkerungsschutz) | 14 Mio. NINA-Nutzer zeigen Dauerbedarf; im Projekt bereits vorhanden | DWD, LHP, UBA, NINA (siehe `quellen.md`) | NINA-Lizenz ungeklärt |
| 6 | **Energie am Haus** (Solareignung des Dachs, Wärmeplan-Gebiet, übliche Heizungsart und Baujahr im Umfeld) | 430.000 Steckersolargeräte in einem Jahr; Wärmepläne entscheiden über die nächste Heizung | Zensus-Gitter Heizungsart, Energieträger, Baujahr; Solarkataster der Länder (NRW: https://www.energieatlas.nrw.de/ ); LoD2-Dachformen | Wärmepläne nicht zentral und nicht maschinenlesbar (nur 1.217 öffentlich) [A]; Solarkataster nicht bundesweit einheitlich |
| 7 | **Internet und Mobilfunk an der Adresse** | 300.000 Menschen haben Funklöcher selbst gemessen; für Arbeit zu Hause entscheidend | https://gigabitgrundbuch.bund.de/ (Festnetz 100-m-Gitter, Mobilfunk-Raster) | Lizenz und Dateiadressen ungeprüft (siehe `quellen.md`); Anbieter je Adresse |
| 8 | **Hitze, Luft, Grün** (Sommerhitze-Belastung, Jahreswerte Luft, Grünanteil) | Bis zu 68 % der Gebäude bis 2050 unter hohem Hitzestress (Wüest Partner, Szenario-Obergrenze) [A] haufe.de | UBA-Luftdaten; DWD-Klimaraster https://opendata.dwd.de/ ; Copernicus-Landbedeckung | Hitzeinseln in Stadtauflösung nur in einzelnen Städten |
| 9 | **Verkehrssicherheit im Umfeld** (Unfallpunkte, Schulweg, Radverkehr) | Konkreter Alltagsnutzen für Eltern; Daten punktgenau vorhanden | https://unfallatlas.statistikportal.de/ | Nur Unfälle mit Personenschaden; rund 92 % Abdeckung in den heutigen Projektdaten |
| 10 | **Kriminalität mit Einordnung** | Oft gefragt, aber Datenlage trägt nur den Kreis; hohes Risiko der Fehldeutung | PKS je Kreis (BKA) | Kleinräumige Daten nur in einzelnen Städten; Dunkelfeld; Tatort ist nicht Wohnort |

Bewusst nicht in der Liste: Strommix (national, keine Ortsentscheidung), Flugzeuge, Strahlung, Erdbeben. Das sind Schaustücke, keine Entscheidungshilfen. [E]

### 4.2 Zehn Funktionen mit dem größten Nutzen für zahlende Firmen

| Rang | Funktion | Wer zahlt, wofür | Offene amtliche Daten | Was fehlt |
|---|---|---|---|---|
| 1 | **Naturgefahren-Bewertung je Adresse als Sammelabfrage**, mit Quelle, Stand, Methode je Wert | Banken (EBA-Leitlinien seit 1/2026, Taxonomie), Bewerter, Vermittler, Wohnungsunternehmen; heutige Anbieter ohne öffentliche Preise | wie 4.1 Rang 1; BBSR GIS-ImmoRisk als Vergleich; DWD KOSTRA | Klimaszenarien bis 2050 in Gebäudeauflösung; einheitliche Hochwasserdaten aller Länder als Download |
| 2 | **Gebäudemerkmale je Adresse** (Baujahrklasse, Höhe, Grundfläche, Dachform, Nutzung, Wohneinheiten) | Energieversorger, Telekommunikation, Versicherer, Banken, Solar- und Wärmepumpenvertrieb; Kerngeschäft von Nexiga und infas 360 | LoD2 je Land (siehe `quellen.md` B13); ALKIS und Hauskoordinaten in mehreren Ländern offen; Zensus-Gitter | Bundesweit offene Hauskoordinaten und Hausumringe (kostenpflichtig) [S]; Baujahr je Gebäude; Energieausweise sind nicht öffentlich [V] |
| 3 | **Bevölkerung und Wohnen im 100-m-Gitter als Schnittstelle** (Einwohner, Alter, Haushalte, Miete, Eigentum im Umkreis oder Einzugsgebiet) | Handel, Franchise, Gastronomie, Praxen, Planungsbüros; Targomo verlangt dafür bis 2 Euro je 1.000 Abfragen | Zensus 2022 Gitterdaten (DL-DE-BY-2.0 laut `quellen.md`) | Einkommen und Kaufkraft unterhalb der Gemeinde; Fortschreibung nach 2022 |
| 4 | **Erreichbarkeit und Einzugsgebiete** (Isochronen zu Fuß, Rad, Auto, ÖPNV; erreichte Einwohner) | Handel, Logistik, Immobilien, Kommunen | OSM, DELFI-GTFS | Verkehrslage in Echtzeit (kommerziell) |
| 5 | **Wärme- und Energiedaten je Baublock** (Heizungsart, Energieträger, Baualter, abgeleiteter Wärmebedarf, Wärmeplan-Gebiet) | Stadtwerke, Planungsbüros (rund 8.000 Gemeinden bis Mitte 2028 [E aus A]), Heizungs- und Sanierungsvertrieb | Zensus-Gitter; LoD2-Volumen; Wärmepläne der Kommunen | Verbrauchsdaten der Netzbetreiber; Wärmepläne als Geodaten |
| 6 | **Energie-Infrastruktur und Flächenkulisse** (Anlagen aus dem MaStR, Leitungen, Umspannwerke, Schutzgebiete, Abstände, Gelände) | PV-, Wind-, Speicher-Projektierer, Ladepunktbetreiber | https://www.marktstammdatenregister.de/MaStR/Datendownload ; BfN-Schutzgebiete; DGM; OSM-Leitungen | **Freie Netzanschlusskapazität** (geplant in § 17c EnWG-E, Stand offen) [S]; Flurstückseigentümer (nicht öffentlich) [V] |
| 7 | **Lage- und Marktkennzahlen für Immobilien** (Bodenrichtwert, Zensus-Miete, Leerstand, Eigentümerquote, Mikrolage-Merkmale als Baustein fürs Exposé) | Makler-Software, Portale, Bewerter; heute 20 bis 60 Euro je Bewertung [A] | BORIS der Länder; Zensus | Transaktionspreise (Gutachterausschüsse, meist kostenpflichtig); einheitlicher BORIS-Download |
| 8 | **Breitband- und Mobilfunkversorgung als Daten** | Netzbetreiber (Ausbauplanung, Wettbewerb), Immobilienportale, Standortsuche für Büros | Gigabit-Grundbuch | Adressgenaue Verfügbarkeit je Anbieter |
| 9 | **Lade- und Mobilitätsdaten** (Ladesäulenregister, Kfz-Bestand, Verkehrsmengen, daraus Ladebedarf je Gebiet) | Ladepunktbetreiber, Handel mit Parkplätzen, Kommunen | Ladesäulenregister der BNetzA; BASt-Zählstellen; KBA | Belegung in Echtzeit (Mobilithek, Anmeldung); Verkehrsmengen abseits der Fernstraßen |
| 10 | **Betriebseigenschaften der Schnittstelle** (Sammelabfrage, feste Versionen, Verfügbarkeitszusage, Herkunftsnachweis je Wert, Erlaubnis zum Speichern) | Alle obigen; Voraussetzung für jede Einbindung in Fremdsoftware. Targomo verbietet dauerhaftes Speichern [A], das ist ein Unterscheidungsmerkmal | entfällt | Dauerbetrieb und Finanzierung (Vorgänger sind daran gescheitert) |

Folgerung [E]: Rang 1 beider Listen ist dasselbe Thema. Hochwasser und Starkregen an der Adresse ist der Punkt mit dem größten gemeinsamen Nutzen, belegtem Bedarf, frischer offener Datenquelle (BKG, 1 m) und einem Markt, dessen Anbieter keine Preise nennen. Danach folgen für beide Gruppen die Zensus-Werte im 100-m-Gitter und die Erreichbarkeit.

---

## 5. Rechtliche Grenzen

Keine Rechtsberatung. Wo es auf den Wortlaut ankommt, das Gesetz selbst lesen.

### 5.1 Scoring nach Wohnort (Geoscoring)

- Seit **20. November 2026** gilt § 37a BDSG (verkündet am 12. Mai 2026, BGBl. 2026 I Nr. 139, mit dem Umsetzungsgesetz zur Verbraucherkreditrichtlinie); § 31 BDSG ist aufgehoben. [S] https://www.verbraucherzentrale-niedersachsen.de/wissen/digitale-welt/datenschutz/schufa-crif-co-neue-regeln-fuer-bonitaetsscores-und-auskunfteien-119831 , [A] https://cms.law/de/deu/legal-updates/37a-bdsg-neue-regeln-fuer-scoring-und-bonitaetspruefung
- Für die Berechnung von Wahrscheinlichkeitswerten über Personen sind unter anderem **Anschriftendaten** verboten, daneben Name, besondere Kategorien nach Art. 9 DSGVO, Daten aus sozialen Netzwerken, Kontobewegungen, Daten Minderjähriger. Zweck laut CMS: Geoscoring verhindern, also dass jemand wegen des Wohnumfelds schlechter bewertet wird. Die Regel erfasst Auskunfteien und ausdrücklich auch internes Scoring von Unternehmen und Banken; nach einer Lesart nicht nur Bonität, sondern auch Betrugs-Scores. [A] cms.law (wie oben)
- Hintergrund: EuGH vom 7. Dezember 2023 (C-634/21), Score als automatisierte Einzelentscheidung nach Art. 22 DSGVO, wenn er maßgeblich über einen Vertrag entscheidet. [S] https://www.ihk.de/hannover/hauptnavigation/recht/aktuell3/eugh-schraenkt-verwendung-des-schufa-scores-ein-6009856
- **Folge für das Projekt** [E]: Kennzahlen über Orte und Gebäude (Überflutungstiefe, Lärm, Miete im Gitter) sind etwas anderes als ein Wert über die Zahlungsfähigkeit einer Person. Die Grenze wird überschritten, sobald aus Lagewerten ein Gesamtwert „gute/schlechte Adresse“ gebildet wird, der sich zur Beurteilung von Bewohnern eignet (Mieterauswahl, Kredit, Ratenkauf, Versandhandel). Deshalb: keine zusammengefasste Bewertungszahl je Adresse, keine Merkmale über Bewohner (Einkommen, Herkunft, Zahlungsverhalten) unterhalb der Gitterzelle, und in den Nutzungsbedingungen der Schnittstelle die Verwendung für Personen-Scoring ausschließen. Banken dürfen Lagewerte für die Bewertung der **Sicherheit** (des Gebäudes) verwenden; ob sie in ein Personen-Scoring einfließen dürfen, ist deren Prüfung, spricht aber gegen ein Produkt, das genau dafür wirbt.

### 5.2 DSGVO bei adress- und gebäudegenauen Daten

- Ob Geodaten personenbezogen sind, ist nicht allgemein geklärt; der Behördenleitfaden des Bundes (IMAGI) stellt fest, dass sich eine klare Linie weder in Rechtsprechung noch Literatur durchgesetzt hat. Er nennt für die Bundesverwaltung vier Schwellen, bei denen in der Regel das öffentliche Interesse überwiegt: Karten kleiner als 1 : 5.000; Luftbilder mit 20 cm je Bildpunkt oder gröber; **Raster 100 m x 100 m oder größer**; **mindestens auf vier Haushalte zusammengefasste Angaben**. [A] https://hohen-neuendorf.de/sites/default/files/beteiligungsverfahren/behoerdenleitfaden_zum_datenschutz_bei_geodaten_und_-diensten.pdf (PDF heute geladen und mit pdftotext gelesen). Einschränkung: Der Leitfaden zitiert das BDSG in der Fassung vor der DSGVO (laut Suchtreffer von 2013), ist eine Empfehlung für Bundesbehörden und nicht bindend für Private.
- **Folge** [E]: 1-km- und 100-m-Gitter des Zensus liegen an oder über der Schwelle und kommen bereits mit amtlicher Geheimhaltung. Sachdaten über ein einzelnes Einfamilienhaus (Überflutungstiefe, Solarertrag, Baujahr) können sich auf den Eigentümer beziehen; amtliche Stellen veröffentlichen solche Karten trotzdem, gestützt auf ein öffentliches Interesse. Ein privates Projekt braucht eine eigene Rechtsgrundlage (berechtigtes Interesse, Art. 6 Abs. 1 Buchst. f DSGVO) und sollte je Ebene festhalten, warum sie unkritisch ist. Vorsicht bei allem, was Bewohner statt Gebäude beschreibt, und bei Zellen mit sehr wenigen Haushalten.
- Eingegebene Adressen sind personenbezogene Daten des Anfragenden. Die Projektregel „Adressen werden nicht gespeichert“ muss auch für Protokolle, Fehlerberichte und Drittanbieter gelten (die Adresssuche geht an Photon; das gehört in die Datenschutzerklärung). [E]

### 5.3 Kriminalitätskarten: Diskriminierung und Fehldeutung

- Einwände aus Kriminologie und Stadtforschung: Karten lassen Kriminalität als feste Eigenschaft eines Ortes erscheinen; rot markierte Gebiete wirken wie das Etikett „Problemkiez“. [S] https://bmgev.de/mieterecho/artikel/problemkieze-und-kriminalitaetskarten Orte mit mehr Kontrollen erzeugen mehr registrierte Taten und bestätigen so ihre Einstufung; Einstufungen sind ohne offene Zahlen nicht überprüfbar; Anwohner werden „in Mithaftung genommen“. [A] https://netzpolitik.org/2026/kriminalitaetsbelastung-in-berlin-problematisches-herrschaftswissen/
- Derselbe Beitrag zieht daraus den Schluss, die Zahlen sollten kleinräumig **veröffentlicht** werden. Der Streit geht also um Einordnung, nicht um Geheimhaltung. [A]
- Fachliche Grenzen der PKS [V]: erfasst nur angezeigte Taten (Dunkelfeld, Anzeigeverhalten); Tatort ist nicht Wohnort (Bahnhöfe, Innenstädte, Flughäfen, Grenzkreise); Häufigkeitszahl bezieht sich auf Einwohner, nicht auf Anwesende; kleine Fallzahlen schwanken stark.
- Allgemeines Gleichbehandlungsgesetz [V]: Bei Vermietung und Massengeschäften ist Benachteiligung wegen ethnischer Herkunft unzulässig; ein Auswahlkriterium „Wohngegend“ kann mittelbar benachteiligen. Verantwortlich ist, wer auswählt, aber ein Werkzeug, das dazu einlädt, ist angreifbar.
- **Folge** [E]: Die vorhandenen Vorkehrungen des Projekts (grau bei kleinen Fallzahlen, kein Rang, Kennzeichnung geschätzter Werte) sind richtig und sollten bleiben. Zusätzlich: Kriminalität nicht unterhalb der amtlich veröffentlichten Ebene schätzen oder verteilen, nicht mit Bevölkerungsmerkmalen (Staatsangehörigkeit, Alter) in einer Ansicht koppeln, kein „Sicherheits-Score“, Hinweis auf Tatortprinzip und Dunkelfeld direkt an der Zahl.

### 5.4 Gefahrenkarten: Aussagekraft und Haftung

- Die BKG-Starkregenkarte ist ausdrücklich eine **Hinweis**karte: Kanalnetz und Versickerung sind vernachlässigt, der gesamte Niederschlag fließt oberflächlich ab; sie soll einen Überblick geben und Grundlage für genauere Untersuchungen sein. [A] https://sgx.geodatenzentrum.de/web_public/gdz/dokumentation/deu/hwk_srg.pdf
- Der GDV-Check zeigt nicht die Versicherungsklasse; die Einstufung der Versicherer kann abweichen. [A] dieversicherer.de
- **Folge** [E]: An der Adresse keine Ja/Nein-Aussage „gefährdet“ treffen, sondern Szenario, Tiefe, Quelle, Stand und die genannten Vereinfachungen zeigen und auf die zuständige Stelle verweisen. Keine Aussage zur Versicherbarkeit. Amtliche Warnungen unverändert und mit Zeitstempel wiedergeben (siehe `quellen.md` A2). Eigentümer können eine Wertminderung durch die Darstellung befürchten; dem begegnet man mit amtlicher Quelle und unveränderter Wiedergabe, nicht mit eigenen Einstufungen.

### 5.5 Lizenzen und Datenbankrechte

- ZÜRS Geo, K.A.R.L., Kaufkraftdaten und Portal-Preisdaten sind nicht offen und dürfen nicht nachgebaut oder abgegriffen werden. [V]
- Amtliche Hauskoordinaten: Lizenz untersagt das Herausziehen postalischer Adressen über die erlaubte Nutzung hinaus. [S] sg.geodatenzentrum.de (wie oben)
- OSM steht unter ODbL: Namensnennung, und abgeleitete Datenbanken müssen unter gleichen Bedingungen weitergegeben werden. Das ist bei einer kostenpflichtigen Schnittstelle zu beachten, wenn amtliche Daten mit OSM vermischt ausgeliefert werden. [V]
- Bodenrichtwerte, Lärm- und Hochwasserkarten haben je Land eigene Lizenzen (siehe `quellen.md`). Die Projektregel „Quelle, Stand, Lizenz je Zahl“ ist zugleich die Voraussetzung dafür, dass Firmen die Daten überhaupt verwenden dürfen. [E]
- Bei einem kostenpflichtigen Angebot prüfen, welche Quellen kommerzielle Nutzung erlauben (DL-DE-BY-2.0 und CC BY 4.0 erlauben sie [V]; NINA, Autobahn-API, Intensivregister sind ungeklärt, siehe `quellen.md`).

---

## 6. Was das für das Projekt heißt [E]

1. Der nächste Baustein mit dem besten Verhältnis aus belegtem Bedarf und offener Datenlage ist **Starkregen und Hochwasser an der Adresse** in `v1/punkt`: BKG-WMS für 14 Länder, dazu die Hochwassergefahrenkarten. Vorher zu klären: Lizenz und Abrufbedingungen des BKG-Dienstes, die zwei fehlenden Länder, Formulierung ohne Ja/Nein-Urteil.
2. Danach **Zensus im 100-m-Gitter** (steht schon im Plan) und **Lärm**. Zusammen mit Erreichbarkeit aus OSM und GTFS ergibt das die „Mikrolage“, für die Makler-Software heute je Bericht bezahlt.
3. Ein Firmenangebot wäre weniger „mehr Daten“ als **Sammelabfrage, feste Versionen, Herkunftsnachweis und Verfügbarkeit**. Der Vergleichspreis am Markt für Abfragen liegt bei Cent-Bruchteilen je Aufruf (Targomo), für fertige Berichte bei zweistelligen Eurobeträgen.
4. Nicht anbieten: eine Gesamtnote je Adresse, Aussagen über Bewohner, kleinräumig geschätzte Kriminalität.

## 7. Nicht geprüft oder offen

- Preise aller Geomarketing- und Klimarisiko-Anbieter (nur auf Anfrage).
- Nutzerzahlen von Hochwasser-Check, Naturgefahrenportal, Solarkatastern, Zensus-Atlas, GIS-ImmoRisk.
- Ob GIS-ImmoRisk kostenlos und für Einzeladressen frei nutzbar ist (Artikel nennt keine Kosten).
- Lizenz und Nutzungsbedingungen des BKG-WMS zur Starkregenkarte; warum Bayern und Baden-Württemberg fehlen; ob der Download inzwischen bereitsteht.
- Stand des Netzanschlusspakets (§ 17c EnWG-E) und des Gesetzes zum Elementarschutz.
- Wortlaut von § 37a BDSG (nur über Kanzlei- und Verbraucherzentralen-Seiten gelesen, nicht im Bundesgesetzblatt).
- Ob der Berliner Kriminalitätsatlas als interaktive Karte tatsächlich eingestellt wurde.
- Aktualität des Behördenleitfadens zum Datenschutz bei Geodaten nach Inkrafttreten der DSGVO; neuere Handreichung des Umweltbundesamts (2022, Teil 2) nicht gelesen: https://umweltbundesamt.de/sites/default/files/medien/11850/publikationen/handreichung_teil2.pdf
- Suchinteresse und Zahlungsbereitschaft privater Nutzer: keine Daten.
