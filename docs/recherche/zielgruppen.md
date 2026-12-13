# Wer würde den „Deutschland Digital Twin“ noch nutzen, und was fehlt dafür?

Stand 9. Dezember 2026. Websuche funktionierte (US-Suchmaschine, deutsche Nischenanbieter schlecht abgedeckt). Im Repo wurde nichts geändert. `docs/recherche/bedarf.md` und `vergleich.md` decken Privatleute, Banken, Handel und amtliche Portale schon ab; hier steht nur, was darüber hinausgeht.

Kennungen: **[A]** Seite heute gelesen, **[S]** nur Suchtreffer, **[D]** Drittquelle (meist Wettbewerber, beim Anbieter nachprüfen), **[T]** eigener Test der Live-API, **[E]** Einschätzung.

## Kurzurteil

1. Die realistischsten weiteren Nutzer sind **Ausbau-Handwerk mit öffentlichen Aufträgen**, **kleine Planungs- und Ingenieurbüros**, **Lokal- und Datenjournalisten** sowie **Entwickler** kleiner ConTech-/PropTech-Produkte. Hauskäufer sind die größte Gruppe, aber nur als Zweitverwertung. [E]
2. Das stärkste Argument ist der Preis: Ausschreibungsdienste kosten rund 700 bis 2.000 Euro netto im Jahr, mit Jahresbindung. Das größte Hindernis ist die Abdeckung: Die eigene API sagt, es seien „vor allem EU-weite Verfahren, kleinere Aufträge fehlen oft“ [T]. Genau die kleinen Lose braucht das Handwerk.
3. Betreiberangaben: Der Nutzer hält sie für unerheblich (13. Dezember 2026); sie sind kein Hindernis dieser Liste mehr. `betreiber.json` bleibt leer, bis er Angaben liefert. Vertrauen schaffen stattdessen Quelle, Stand und Lizenz an jeder Zahl, der offene Code und `/api/status`.
4. Nicht lohnend: Versicherer, Wind-/Solar-Projektierer, Schwertransport, Glasfaser-Netzbetreiber, Makler-Bewertung. Dort fehlen die entscheidenden, nicht offenen Daten.

## 1. Zielgruppen

| Gruppe | Problem, das die Seite löst | Passende Daten | Heute genutzt | Wechsel? |
|---|---|---|---|---|
| **Handwerk (SHK, Elektro, Dach)** | Öffentliche Lose im Umkreis ohne Abo finden; Schlechtwettertage | `v1/vergabe` mit `gewerk=`, Atom-Feed, Bauwetter-Kalender | evergabe.de, Vergabe24, subreport (Preise in Abschnitt 2); für Privatkunden MyHammer, laut Vergleichsseiten grob 25 bis 60 €/Monat plus Lead-Gebühren, Angaben widersprüchlich [S] | Ja beim Preis, nein bei der Trefferzahl: je Gewerk 1 bis 18 offene Verfahren im 50-km-Umkreis [T]. Laut ZDH stammt etwa jeder siebte Auftrag von der öffentlichen Hand, kleine Betriebe scheuen die Bürokratie [S]. Privatkunden-Leads kann die Seite nicht liefern. |
| **Projektentwickler Wind/Solar/Speicher** | Bestand und Planung im Umfeld sehen | `v1/energie`, Leitungen (OSM), BGR, Hochwasser | dvlp.energy: über 1.500 Datensätze, eigene Netzdaten, Raumordnung, automatisierte Eigentümeranfragen; „ein Großteil der Projektentwickler“ arbeite damit (Eigenangabe), Preise nicht genannt [A]. Nefino [S]. Kostenlose edna-Karte der Einspeiser je Verteilnetz aus dem MaStR, ohne freie Kapazität [A] | Nein. Es fehlen Flurstücke, Regionalpläne, Schutzgebiete und freie Netzkapazität (bundesweite Auskunft erst über § 17c EnWG-E geplant [S]). Höchstens Vorab-Blick für Bürgerenergie und Kommunen. |
| **Planungs- und Ingenieurbüros** | Erste Standorteinschätzung im Angebot; Planungsausschreibungen | `v1/standort`, Starkregen-WMS, Unfälle, Haltestellen, Zensus-Gitter | Eigenes GIS mit Länder-WMS; Leitungsauskunft über BIL oder infrest (145 € Komplettservice, Artikel undatiert [S]) | Teilweise, als Zeitersparnis. Hürden: Maßstab 1:200.000 bis 1:250.000, kein PDF-Export, `v1/vergabe` enthält nur Bauleistungen, keine Planungsleistungen. |
| **Makler, Gutachter, Hausverwaltungen** | Lagebeschreibung fürs Exposé | Zensus-Miete und Leerstand, ÖPNV, Unfälle, Hochwasser | ImmoScout24-Standortanalyse, in der Silber- und Gold-Mitgliedschaft enthalten [S]; Sprengnetter, PriceHubble, on-geo, geomap (Preise in `bedarf.md`) | Kaum. Wertbestimmend sind Preisdaten, die nicht offen sind; die Lage-Beigabe ist im Portalpaket schon drin. Hausverwaltungen: kein Beleg für Bedarf gefunden (nicht belegt). |
| **Versicherer, Versicherungsmakler** | Elementarrisiko vorab | BfG-Hochwasserflächen, Starkregen-WMS, Pegel | ZÜRS Geo (nur Versicherer); GDV-Hochwasser-Check, kostenlos, adressgenau, Mitgliedsunternehmen können ihn per iFrame einbinden [S] | Nein. Kostenloser, adressgenauer Check des Branchenverbands existiert. Ob Makler ihn einbinden dürfen: nicht belegt. |
| **Kommunen, Wirtschaftsförderung** | Kennzahlen ohne eigenes GIS | Kreiswerte, Baugenehmigungen, Energieanlagen | Standortportale der Länder und IHKs (Bayern kostenlos, mit Gewerbeflächen und Strukturdaten [S]), Wegweiser Kommune, INKAR | Kaum. Daten nur je Kreis, nicht je Gemeinde; Beschaffung braucht einen benannten Betreiber. Kleine Gemeinden als Gelegenheitsnutzer. [E] |
| **Lokal-/Datenjournalismus** | „Was heißt das bei uns?“ mit Quelle und Stand | `v1/kreis`, Unfallpunkte, Zensus, Vergabe-Zuschläge mit Auftragnehmer und Wert, Energieanlagen | Regionalstatistik, INKAR; CORRECTIV.Lokal bereitet Daten je Region kostenlos auf, über 2.000 Mitglieder [S] | Ja, wenn CSV-Download, Zeitreihen und einbettbare Karte kommen. Zahlt nichts, bringt Reichweite und Fehlerfunde. |
| **Logistik, Schwertransport** | Baustellen auf der Strecke | Baustellen (3 Länder), BASt-Arbeitsstellen | VEMAGS (Genehmigung), Fraunhofer TruckTrix, Bentley Superload [S] | Nein. Es fehlen Brückenlasten, Durchfahrtshöhen und Routing; Baustellen nur aus drei Ländern. |
| **Privatleute (Hauskauf, Umzug)** | Alles zur Adresse auf einer Seite | Ortsauskunft insgesamt | Portale, GDV-Check, Zensus-Atlas, Unfallatlas einzeln | Ja als Gelegenheitsnutzung, aber Lärm, Bodenrichtwert und Breitband fehlen (siehe `bedarf.md`). Kein Wiederkehrgrund. |
| **Entwickler (PropTech, ConTech)** | Ein Aufruf statt 15 Behördendienste | Alle `v1/*`, CORS offen (`access-control-allow-origin: *` [T]) | Targomo (0,15 bis 2 € je 1.000 Abfragen, `bedarf.md`); bund.dev dokumentiert nur Einzel-APIs; Open-Meteo als Muster: nicht-kommerziell frei, kommerziell laut Drittquelle ab 29 €/Monat [S] | Für Prototypen ja. Für Produkte nein, solange Betreiber, Nutzungsbedingungen, Versionierung und Verfügbarkeitsaussage fehlen. |
| **Energieberater** | Wärmenetz oder eigene Heizung? Umfelddaten | `v1/energie`, Solaranlagen je Kreis | Bilanzsoftware (Hottgenroth u. a.); Wärmepläne je Stadt (Berlin, Hamburg adressgenau [S]) | Derzeit nein. Der Kern (Wärmeplan-Gebiet je Adresse) ist nicht bundesweit erfasst; die Erfassung ist Ländersache, die dena nennt den KWW-Wärmewendeatlas als ersten Schritt [S]. |
| **Netzbetreiber, Tiefbau Glasfaser** | Trassen, Mitverlegung | OSM-Leitungen, Baustellen | Infrastrukturatlas der BNetzA (Einsicht nur auf Antrag für Berechtigte [S]), BIL, infrest | Netzbetreiber nein (OSM-Leitungen sind keine Planauskunft). Tiefbaufirmen ja, aber als Bauunternehmen über die Vergabe-Funktion, also die schon vorhandene Zielgruppe. |

## 2. Wettbewerber und Lücke

**Ausschreibungsdienste**

| Anbieter | Preis | Kennung |
|---|---|---|
| evergabe.de | Basic kostenfrei (Suche bundesweit); Pro 83 €/Monat, jährlich 59 €/Monat, mit Suchprofilen und E-Mail-Benachrichtigung; Pro 3+ 170 bzw. 86 €/Monat mit Marktbeobachtung der Zuschläge | [A] Preisliste des Anbieters |
| Vergabe24 | Bundesland-Tarife ab 20,25 €/Monat, Deutschland 90 €/Monat, „Vergabe24 direkt“ 135 €/Monat, Jahresabo, netto | [D] Jorpex |
| subreport | Profi 84 €/Monat, Premium 172 €/Monat, 12 Monate Mindestlaufzeit | [D] Jorpex |
| DTAD | Keine öffentliche Preisliste; Jahresvertrag mit automatischer Verlängerung | [D] Jorpex |
| ibau | Keine öffentlichen Preise, individuelles Angebot nach Gebietsgröße; Xplorer mit über 1 Mio. Bauvorhaben, auch private und gewerbliche, Ansprechpartner je Projekt, tägliche E-Mail | [A] |
| bi-medien | Ausschreibungen plus private geplante Bauprojekte; Preise nicht gefunden | [S] |
| Jorpex | ab 49 USD/Monat, monatlich kündbar | [D] Eigenangabe |
| KI-Dienste | VergabeHero mit kostenloser Version, Tendigo mit kostenlosem Plan | [S] |
| service.bund.de, oeffentlichevergabe.de | Kostenlos. Suchauftrag mit E-Mail laut Drittquelle; laut einer Bremer Verwaltungsseite Komfortfunktionen nach Anmeldung mit ELSTER-Unternehmenskonto | [S], auf den Portalen selbst nicht prüfbar |

- **Lücke**: kostenlos, ohne Konto, Umkreis auf der Karte, Gewerk-Filter, Feed, und Vergabe zusammen mit Wetter, Baustellen und Standort-Check. Das bietet keiner der gefundenen Dienste in dieser Kombination. [E]
- **Keine Lücke**: Abdeckung. Die Bezahldienste leben von Unterschwellen-Vergaben aus Hunderten Portalen und von privaten Bauvorhaben. ibau nennt über 180.000 bzw. über 450.000 Bekanntmachungen im Jahr (widersprüchliche Eigenangaben [S]); die Seite zeigt bundesweit 2.357 offene Bauausschreibungen [T]. Die Größen sind nicht direkt vergleichbar, die Größenordnung des Abstands ist aber deutlich.
- **Bauwetter**: Wetterkontor bietet Prognosen für die Bauwirtschaft, Preise nicht gefunden [S]. Der feste Schwellen-Kalender ist eine kleine, echte Besonderheit. [E]

**Standort- und Risikodaten**: Nexiga, infas 360, Targomo, PriceHubble, K.A.R.L. und Munich Re stehen in `bedarf.md`; neue Preise wurden nicht gefunden. Die Lücke ist dort nicht „billiger“, sondern „offen dokumentiert, mit Herkunft je Wert und Erlaubnis zum Speichern“. [E]

**Offene Aggregatoren**: bund.dev, GovData, Dashboard Deutschland und Zensus-Atlas stehen in `vergleich.md`. Die Lücke bleibt die gebündelte Antwort je Koordinate.

## 3. Was verbessert werden müsste

**Vertrauen**
- Eigene Domain statt `pages.dev`, Statusseite, Änderungsprotokoll der API, Stand je Datensatz sichtbar.
- Vergabe-Abdeckung in Zahlen offenlegen (Anteil Oberschwelle und Unterschwelle, je Land), statt nur „fehlen oft“.

**Fehlende Daten**

| Datum | Für wen | Offen verfügbar? |
|---|---|---|
| Unterschwellen-Vergaben der Länderportale | Handwerk, Bau | Wie vollständig sie im Bekanntmachungsservice landen: nicht belegt. Zusatzquellen je Land wären einzeln zu prüfen. |
| Planungsleistungen (CPV 71) aus derselben CC0-Quelle | Ingenieurbüros | Ja. Kleinster Aufwand mit neuer Zielgruppe. [E] |
| Private Bauvorhaben, Baugenehmigungen einzeln | Handwerk | Nein, nur Statistik je Kreis (README). Kerngeschäft von ibau. |
| Wärmeplan-Gebiete | Energieberater, SHK | Nur je Stadt, nicht bundesweit [S] |
| Freie Netzkapazität, Flurstücke | Projektierer | Nicht offen [S] |
| Lärm, Bodenrichtwerte, Breitband | Privatleute, Makler | Teils offen, siehe `quellen.md` B6 bis B8 |
| Gemeindeebene, Zeitreihen, CSV | Journalisten, Kommunen | Regionalstatistik, dl-de/by-2-0 |

**Fehlende Funktionen**
- E-Mail-Benachrichtigung. Sie ist bei den Bezahldiensten der Kern des Produkts; der Atom-Feed erreicht Handwerker kaum. [E]
- PDF- oder Druckbericht je Standort, CSV- und GeoJSON-Export, einbettbare Karte.
- Für Entwickler: Nutzungsbedingungen, Anfragegrenzen, Versionszusage, Sammelabfrage, OpenAPI-Beschreibung. API-Schlüssel erst, wenn Missbrauch auftritt.

**Rechtliche Grenzen**
- GeoNutzV erlaubt kommerzielle und nicht-kommerzielle Nutzung geldleistungsfrei; Quellenvermerk und Veränderungshinweis sind Pflicht [S, gesetze-im-internet.de]. Für API-Weiterverwender heißt das: Der Vermerk muss in der Antwort stehen, was die Seite schon tut.
- ODbL (OSM-Leitungen, Straßen im Bau): Weitergabe abgeleiteter Datenbanken nur unter ODbL. OSM-Inhalte in der API getrennt und gekennzeichnet halten (Wortlaut nicht neu geprüft, siehe `bauprojekte.md` 5.3).
- § 37a BDSG und Kleinräumigkeit: unverändert wie in `bedarf.md`. Für Versicherungs- oder Makler-Anwendungen keine Gesamtnote je Adresse.
- `v1/vergabe` nennt Auftragnehmer mit Auftragswert und eine „Marktübersicht“. Die Quelle ist CC0, aber Einzelunternehmer sind natürliche Personen; ob daraus eine Rangliste gebildet werden darf, ist ungeprüft. [E]
- E-Mail-Abos bedeuten Speicherung von Adressen: Datenschutzhinweis, Double-Opt-in, Auftragsverarbeitung. Das bricht die bisherige Regel „keine Speicherung“ und wäre eine bewusste Entscheidung.

## 4. Rangliste (Einschätzung)

| Rang | Gruppe | Bedarf | Erreichbarkeit | Aufwand | Begründung |
|---|---|---|---|---|---|
| 1 | **Ausbau-Handwerk und kleine Tiefbauer mit öffentlichen Aufträgen** | hoch | mittel (Kammern, Innungen, Fachpresse) | mittel | Preisabstand zu 700 bis 2.000 € im Jahr ist real und die Funktion ist da. Steht und fällt mit Unterschwellen-Abdeckung und E-Mail. |
| 2 | **Kleine Planungs- und Ingenieurbüros** | mittel | gut (dieselben Kanäle) | gering | CPV 71 ergänzen, Standort-Check als PDF. |
| 3 | **Lokal- und Datenjournalismus** | mittel | gut (CORRECTIV.Lokal, über 2.000 Mitglieder [S]) | gering | Kein Geld, aber Reichweite, Verlinkung und Qualitätskontrolle. Braucht CSV und Gemeindeebene (seit 13. Dezember 2026: `v1/kennzahlen` mit INKAR für rund 11.000 Gemeinden). |
| 4 | **Entwickler kleiner ConTech-/PropTech-Produkte** | mittel | mittel (bund.dev-Umfeld, GitHub) | gering bis mittel | Die API ist das am wenigsten umkämpfte Stück. Braucht Bedingungen und Stabilität; ohne Finanzierung droht das Ende wie bei Datenguide. |
| 5 | **Privatleute beim Hauskauf oder Umzug** | hoch | schwer (nur über Suchmaschinen) | hoch | Größte Gruppe, aber Lärm, Bodenrichtwert und Breitband fehlen, Nutzung einmalig. |

**Lohnt nicht:**
- **Versicherer und Versicherungsmakler**: ZÜRS und der kostenlose GDV-Check besetzen das Feld; die Daten der Seite sind gröber.
- **Wind-/Solar-/Speicher-Projektierer**: Spezialsoftware mit Flurstücken, Raumordnung und Netzdaten; die fehlenden Daten sind nicht offen.
- **Schwertransport und Logistik**: braucht Routing, Brückendaten und bundesweite Baustellen.
- **Glasfaser-Netzbetreiber**: Infrastrukturatlas und Planauskunft sind verbindlich, OSM ist es nicht.
- **Makler und Gutachter**: wollen Preise, haben die Lage im Portalpaket.
- **Energieberater**: erst sinnvoll, wenn Wärmepläne bundesweit als Geodaten vorliegen.
- **Kommunen als Kunden**: beschaffen nicht bei einer anonymen Einzelperson; als Leser willkommen.

## Stand der Umsetzung (9. Dezember 2026, abends)

Aus Abschnitt 3 ist umgesetzt:

| Lücke | Stand |
|---|---|
| Statusseite, Änderungsprotokoll, Stand je Datensatz | `/api/status`, `AENDERUNGEN` in `/api`, beides auf `doku.html` |
| Vergabe-Abdeckung in Zahlen | Block `abdeckung` in `v1/vergabe` (EU-weit, national, ohne Angabe, je Land). Dabei fiel auf, dass das Build-Skript nationale Kurzformat-Bekanntmachungen verworfen hatte; seit der Korrektur sind von rund 5.500 offenen Einträgen etwa 2.500 national. |
| Planungsleistungen (CPV 71) | `gewerk=planung` |
| Druckbericht, CSV, GeoJSON, einbettbare Karte | `bericht.html`, `format=csv|geojson`, `/?einbetten` |
| OpenAPI, Sammelabfrage, Regeln zu Nutzung und Stabilität | `/api/openapi.json`, `v1/bau`, `v1/ort`, Regeln in `/api` |
| Bodenrichtwerte | `v1/bodenrichtwert`, acht Länder mit offenem Dienst; die übrigen acht mit Begründung leer |
| Lärm | `v1/laerm`, nur Schiene (Eisenbahn-Bundesamt). Straße, Flug und Industrie fehlen: Der Dienst des Umweltbundesamts nennt keine Lizenz. |
| Breitband und Mobilfunk | `v1/breitband`: Festnetz im 100-m-Gitter, Block `mobilfunk` mit der Zahl der Netzbetreiber je Technik |
| Kreiswerte als Tabelle | `v1/kreise?format=csv` |

Weiter offen: eigene Domain und E-Mail-Benachrichtigung (das Speichern der Adressen ist erlaubt, es fehlt eine Absender-Domain).

Seit 13. Dezember 2026 ergänzt: nationale Ausschreibungen der sechs Vergabeplattformen in Nordrhein-Westfalen (vergabe.NRW, offene Lizenz; beim ersten Lauf 425 offene Bau- und Planungsbekanntmachungen, davon 224 nicht im Bekanntmachungsservice); kein anderes Land bietet seine Vergabedaten offen an.

Weiter offen, weil die Daten fehlen oder nicht frei sind: Unterschwellen-Vergaben außerhalb Nordrhein-Westfalens, die nur auf Plattformen ohne Meldung an den Bund oder auf Gemeindeseiten stehen; private Bauvorhaben; Wärmeplan-Gebiete bundesweit; Schnee-, Wind- und Erdbebenzonen; Straßenlärm (Lizenz); Bodenrichtwerte in acht Ländern.

Gemeindeebene seit 10. Dezember 2026: `v1/gemeinde` und `v1/gemeinden` (CSV je Kreis). Zeitreihen je Gemeinde fehlen weiter: Der Tabellenabruf ohne Anmeldung liefert für Einwohner, Wohnungen, Beschäftigte und Hebesätze nur das jüngste Jahr.

## Nicht geprüft / offen

- Preise von ibau, DTAD, bi-medien, dvlp.energy, Nefino, Wetterkontor, PriceHubble-API: nicht veröffentlicht oder nicht gefunden. Die Preise für Vergabe24 und subreport stammen von einem Wettbewerber (Jorpex); die Preisseite von Vergabe24 gab 404.
- Welche Funktionen oeffentlichevergabe.de und service.bund.de Unternehmen genau bieten (Suchauftrag, E-Mail, ELSTER-Pflicht): beide Seiten waren nicht lesbar.
- Welcher Anteil der Unterschwellen-Bauvergaben im Bekanntmachungsservice landet: keine Zahl gefunden. Das ist die wichtigste offene Frage für Rang 1.
- Nachsuche 13. Dezember 2026 (GovData, Landes- und Stadtportale, Plattformen selbst): Außerhalb Nordrhein-Westfalens bietet keine Vergabeplattform offene Ausschreibungen maschinenlesbar unter offener Lizenz an.
  - Berlin: Der RSS-Feed der Vergabeplattform passt fachlich (PLZ, Frist, VOB/A). Laut Impressum und Nutzungsbedingungen ist aber die öffentliche Verbreitung und das Einstellen in Datenbanken Dritter verboten.
  - Hessen: Die HAD verkauft die XML-Schnittstelle als Lizenz.
  - Sachsen und Bremen (Vergabe@Net): Weiternutzung ausdrücklich untersagt.
  - Bayern, Schleswig-Holstein und Sachsen-Anhalt: kein Export, keine Lizenz.
  - Brandenburg, Rheinland-Pfalz und Niedersachsen (cosinex wie vergabe.NRW): Die Software kann denselben Open-Data-Export, aber keine ID ist veröffentlicht. Eine Anfrage beim Land wäre der aussichtsreichste Weg; `tools/vergabe/nrw.py` könnte sie sofort lesen.
  - Einzelne Gemeinden: Meerbusch (CC0, Opendatasoft) und Leipzig (nur abgeschlossene Vergaben ab 75.000 €).
  - service.bund.de: Der RSS-Feed nennt keine Lizenz.
- Zahl der Betriebe je Gewerk (Elektro, SHK, Dach) und im Bauhauptgewerbe: nur die Gesamtzahl von 1.038.126 Handwerksbetrieben Ende 2025 gefunden [S, ZDH]. Aktuelle Quote der Handwerksbetriebe mit öffentlichen Aufträgen: nur eine Umfrage von 2005 gefunden, daher nicht verwendet.
- Tatsächliche Nutzung von RSS/Atom und iCal bei Handwerkern; Bedarf von Hausverwaltungen; ob Versicherungsmakler den GDV-Check einbinden dürfen: keine Belege.
- Impressumspflicht im konkreten Fall, Zulässigkeit der Auftragnehmer-Rangliste, ODbL-Wortlaut: nicht rechtlich geprüft.
- Stand des Netzanschlusspakets (§ 17c EnWG-E) und Inhalt des KWW-Wärmewendeatlas: nur aus Suchtreffern.
- Die Live-Tests liefen nur gegen drei Koordinaten (Hamburg, Erfurt, Raum Ulm) am 9.12.2026. Die Unterseiten `bau.html` und `impressum.html` antworten mit Weiterleitung (308); ihr Inhalt wurde nicht gelesen.

## Quellen

Eigene Tests
- https://lagebild-dah.pages.dev/api/v1/vergabe?lat=53.55&lon=9.99&umkreis=50
- https://lagebild-dah.pages.dev/data/betreiber.json

Ausschreibungsdienste
- https://a.storyblok.com/f/328997/x/b7506f8103/260922-preisliste-an-evergabe-de.pdf
- https://jorpex.com/de/compare/dtad-alternative/
- https://jorpex.com/de/compare/vergabe24-alternative/
- https://www.ibau.de/services-und-leistungen/ibau-xplorer/leistungsuebersicht/
- https://www.ibau.de/agb/
- https://ibau.de/
- https://www.ihk.de/rhein-neckar/recht/wirtschaftsrecht/oeaw/wege-oeffentliche-ausschreibungen-channel/recherche-vergabe-internet-947260
- https://www.ihk.de/elbeweser/gruendung-und-foerderung/unternehmensfuehrung/oeffentliches-auftragswesen/die-wichtigsten-ausschreibungsblaetter-1701722
- https://www.service.bremen.de/dienstleistungen/vorinformationen-zu-auftragsbekanntmachungen-einsehen-179541
- https://omr.com/en/reviews/product/vergabehero/pricing
- https://www.ki-syndikat.de/tools/tendigo/

Handwerk
- https://www.zdh.de/fachbereiche/wirtschaft-energie-umwelt/auftragswesen-vergabe
- https://www.zdh.de/daten-fakten/betriebszahlen/handwerk-im-zeitverlauf/
- https://www.clean-invoice.com/wissen/allgemein/handwerker-portal-vergleich
- https://www.wetterkontor.de/dienstleistungen/bauwirtschaft

Energie und Netz
- https://www.pv-magazine.de/2025/01/17/start-up-des-monats-dvlp-energy-hilft-bei-der-entwicklung-grosser-photovoltaik-und-batteriespeicherprojekte/
- https://www.pv-magazine.de/2026/08/05/neue-online-karte-zeigt-erneuerbare-einspeiser-aller-verteilnetze/
- https://discovercleantech.com/directory/nefino/
- https://table.media/assets/berlin/260420_referentenentwurf-netzanschlusspaket.pdf
- https://www.berlin.de/sen/uvk/klimaschutz/waermewende/waermeplan/
- https://www.hamburg.de/politik-und-verwaltung/behoerden/bukea/themen/energie/kommunale-waermeplanung/stand-der-hamburger-waermeplanung-881776
- https://www.streit-software.de/wissen/energieberater-software

Versicherung, Immobilien, Kommunen
- https://www.dieversicherer.de/versicherer/wohnen/hochwassercheck
- https://www.dieversicherer.de/versicherer/wohnen/news/hochwasser-check-kostenlos-auf-der-eigenen-website-einbinden-198394
- https://www.immobilienscout24.de/anbieten/gewerbliche-anbieter/inserieren/weitere-produkte/standortanalyse/
- https://omr.com/de/reviews/product/geomap/pricing
- https://www.bayernportal.de/dokumente/leistung/26664380493

Journalismus, Entwickler
- https://correctiv.org/lokal
- https://open-meteo.com/en/pricing
- https://www.ki-syndikat.de/tools/open-meteo/

Tiefbau, Logistik
- https://www.zfk.de/digitalisierung/infrest-bietet-kuenftig-komplettservice
- https://bil-leitungsauskunft.de/wp-99fed-content/uploads/EW_12_2025.pdf
- https://www.bayernportal.de/dokumente/leistung/5887782457229
- https://transport-online.de/news/vemags-wechsel-verbaende-warnen-vor-genehmigungsstau-bei-schwertransporten-194429.html
- https://www.ivi.fraunhofer.de/content/dam/ivi/de/dokumente/flyer/FL_TruckTrix_deu.pdf
- https://www.bentley.com/de/products/superload/

Recht
- https://www.gesetze-im-internet.de/geonutzv/__2.html
- https://www.gesetze-im-internet.de/geonutzv/__3.html
- https://www.ihk.de/aachen/recht/rechtsinformationen/aktuelle-dokumente-zum-thema-recht/impressumspflicht-im-internet-607352
- https://www.it-recht-kanzlei.de/16-fragen-impressumspflicht-antworten-klarheit.html

Im Repo (gelesen, nicht verändert)
- CLAUDE.md
- README.md
- docs/recherche/bedarf.md
- docs/recherche/vergleich.md
- docs/recherche/quellen.md und bauprojekte.md (nur Gliederung)
- public/data/betreiber.json
