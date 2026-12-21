# Befund des feindseligen Richters (Prüfung der Sichtbarkeit)

## Lauf vom 21. Dezember 2026 (Version 1.187.0)

60 Bildschirmfotos aus `node tools/pruefung/sichtbarkeit.mjs --parallel 2` (30 Fragen × Rechner und iPhone 13) gegen die Produktion. Geurteilt hat ein frisches Modell ohne Vorwissen über das Projekt und ohne Zugriff auf den Code (Claude in eigenem Kontext, nur `tools/pruefung/richter.md`, die Tabelle und die Fotos; ein Modell anderer Herkunft stand nicht zur Verfügung). Das Urteil steht unverändert darunter; die Entscheidung, was daraus folgt, trifft der Nutzer.

---

### Urteil des Richters (Sichtbarkeit), Lauf vom 21.12.2026, Version 1.187.0

**Schritt 1**

Die Seite soll auf eine freie Frage zu einem Ort sofort eine kurze, belegte Antwort geben: eine Zahl oder eine ausdrückliche Fehlanzeige mit Quelle. Daneben soll die Karte zeigen, worauf sich die Antwort bezieht. Ein Laie soll die Antwort ohne Scrollen verstehen und erkennen, für welchen Ort sie gilt. Annahme 1: Wer eine Stadt oder einen Stadtteil nennt („in Leipzig“, „Kreuzberg“), will eine Antwort für dieses Gebiet und nicht für einen Punkt, den das Programm gewählt hat. Annahme 2: Der gelb umrandete Kasten oben rechts (Rechner) beziehungsweise unter der Überschrift (iPhone) ist „die Antwort“; der Kasten „Auf der Karte“ ist die Legende der Karte. Annahme 3: Der Nutzer kennt keine Fachbegriffe wie Flurabstand, Flächenkulisse, DOP, Zelle oder Dienst.

**Schritt 2**

| Bild | R1 | R2 | R3 | R4 | R5 | R6 |
|---|---|---|---|---|---|---|
| Schulen_in_Leipzig_Rechner.png | Ja: nächste Schule mit Entfernung und Zahl im Umkreis von 2 km steht oben. | Ja: Meter und Umkreis sind verständlich. | Nein: Die Werte gelten für einen nicht benannten Punkt im Zentrum, das Suchfeld sagt nur „Leipzig“. | Nein: Die Legende nennt „Schulen im Umkreis“, bei dieser Zoomstufe ist aber kein Schulpunkt als solcher erkennbar; die weiße Umrandung hat keine Beschriftung. | Nein: Unter der Antwort folgen der Vergleich und die Schulliste. | Nein: 650 m und 648 m sind eine Rundung, kein Widerspruch. |
| Schulen_in_Leipzig_iPhone_13.png | Ja: Die Antwortbox steht unter der Überschrift. | Ja: Meter und Umkreis. | Nein: Die Überschrift „Leipzig“ deckt eine Punktangabe ab. | Nein: Neben der Nadel sind keine Schulpunkte zu sehen, nur violette Punkte ohne Erklärung. | Nein: Vor der Antwort steht nur Ortsbezogenes. | Nein: kein Widerspruch im Bild. |
| Bodenrichtwert_Mainz_Rechner.png | Ja: 6.535 € je m² mit Stichtag. | Ja: Einheit und Bezug „Grundstück ohne Gebäude“ stehen dabei. | Nein: Der Wert gilt für Zone 1017 (Kerngebiet), angezeigt wird aber „Mainz“; der Vergleich nennt für Mainz 1.329 €/m². | Nein: Die Legende nennt Bodenrichtwerte, im Kartenbild sind keine Zonen oder Werte zu sehen. | Nein: Der Fokuskasten bleibt beim Thema. | Ja: In der Vergleichszeile steht bei „Hier“ ein „–“, obwohl darüber 6.535 €/m² für hier genannt sind. |
| Bodenrichtwert_Mainz_iPhone_13.png | Ja: Die Antwortbox ist sichtbar. | Ja: Einheit und Stichtag. | Nein: Überschrift „Mainz“, der Wert gilt für eine Kerngebietszone. | Nein: keine Bodenrichtwertzonen im Bild. | Nein: Vor der Antwort steht nur Ortsbezogenes. | Nein: Die Vergleichszeile ist abgeschnitten, ein Widerspruch ist nicht sichtbar. |
| Wie_laut_ist_es_in_der_Kastanienallee_Berlin__Rechner.png | Ja: 64 bis 69 dB(A), nachts 55 bis 59 dB(A). | Ja: Der WHO-Richtwert dient als Vergleich. | Ja: „Kastanienallee, Berlin“ mit Nadel an der Straße. | Nein: Die Legende nennt „Straßenlärm 2022“, im Bild ist aber keine Lärmfärbung und keine Farbskala zu erkennen. | Ja: Im Fokuskasten „Lärm“ stehen Bodenrichtwert und Zwangsversteigerungen, die Lärmdetails noch nicht. | Nein: kein Widerspruch. |
| Wie_laut_ist_es_in_der_Kastanienallee_Berlin__iPhone_13.png | Ja: dB-Werte in der Antwortbox. | Ja: WHO-Vergleich. | Ja: Überschrift „Kastanienallee, Berlin“. | Ja: Ein roter und oranger Streifen entlang der Straße ist als Straßenlärm beschriftet (ohne Farbskala). | Nein: nichts Fremdes vor der Antwort. | Nein: kein Widerspruch. |
| Glasfaser_in_Erfurt_Rechner.png | Ja: Glasfaser bis ins Haus 0 %. | Nein: „0 % Glasfaser“ neben „Gigabit über Kabel oder Glasfaser 100 %“ und „100-m-Zelle“ erklären einem Laien nicht, ob er Glasfaser bekommt. | Nein: Es geht um einen Block um einen Punkt, angezeigt wird nur „Erfurt“. | Nein: „Weiß umrandet: die Gitterzelle“, die sichtbare weiße Umrandung ist aber kilometergroß. | Ja: Nach dem Vergleich folgt im Fokuskasten der Bodenrichtwert statt weiterer Breitbandangaben. | Ja: Die Legende (100-m-Zelle) widerspricht der gezeigten Umrandung. |
| Glasfaser_in_Erfurt_iPhone_13.png | Ja: 0 % und 100 % in der Antwortbox. | Nein: derselbe scheinbare Gegensatz zwischen 0 % und 100 %. | Nein: Überschrift „Erfurt“ für eine einzelne Zelle. | Nein: Die weiße Linie oben im Bild ist keine 100-m-Zelle. | Nein: Vor der Antwort steht nur Ortsbezogenes. | Ja: Legende und Umrandung passen nicht zusammen. |
| Hebesatz_Gewerbesteuer_Köln_Rechner.png | Ja: 475 % (2023). | Nein: Ohne Vergleichswert kann ein Laie 475 % nicht einordnen; „Steuermessbetrag“ bleibt unerklärt. | Ja: Der Wert gilt laut Text für die Gemeinde Köln. | Ja: Die Legende sagt, die Karte zeige nur den Ort. | Ja: Im Fokuskasten „Gemeinde“ stehen Bodenrichtwert und Grundstücksmarkt, aber nichts zum Hebesatz. | Nein: kein Widerspruch. |
| Hebesatz_Gewerbesteuer_Köln_iPhone_13.png | Ja: 475 % in der Antwortbox. | Nein: kein Vergleichswert. | Ja: Überschrift „Köln“, Wert für die Gemeinde. | Ja: Die Legende erklärt, dass die Karte nur den Ort zeigt. | Nein: Vor der Antwort steht nur Ortsbezogenes. | Nein: kein Widerspruch. |
| Wie_heizen_die_Häuser_in_Freiburg__Rechner.png | Ja: meist Gas (79,5 %). | Ja: Anteile mit Prozent und Balken. | Nein: Es geht um rund 95 Gebäude um einen Punkt, gefragt war „die Häuser in Freiburg“. | Nein: Die weiß umrandete Fläche ist stadtgroß, nicht „die Gitterzelle“; die olivfarbene Fläche außen hat keine Legende. | Nein: Der Fokuskasten bleibt beim Thema. | Ja: Die Antwort sagt „im Umkreis von 300 m“, der Text darunter „im Quadrat von 300 m“. |
| Wie_heizen_die_Häuser_in_Freiburg__iPhone_13.png | Ja: Gas und Zentralheizung in der Antwortbox. | Ja: Prozentangaben. | Nein: Die Überschrift „Freiburg im Breisgau“ deckt einen 300-m-Ausschnitt ab. | Nein: Die weiße Umrandung ist gemeindegroß, die Olivfläche bleibt unerklärt. | Nein: nichts Fremdes vor der Antwort. | Ja: Die Legende spricht von einer Gitterzelle, gezeigt wird eine Gemeindegrenze. |
| Arbeitslosigkeit_in_Gelsenkirchen_Rechner.png | Ja: Quote 15,2 % für 2025. | Ja: Deutschland 6,3 % als Vergleich. | Ja: kreisfreie Stadt, Kreis gleich Gemeinde. | Ja: Die Legende sagt, dass die Zahlen für Gemeinde oder Kreis gelten. | Nein: Der Fokuskasten zeigt passende Kennzahlen. | Nein: 9.089 von 20.770 passt zu 43,74 % Langzeitarbeitslosen. |
| Arbeitslosigkeit_in_Gelsenkirchen_iPhone_13.png | Ja: Quote in der Antwortbox. | Ja: Vergleich mit Deutschland. | Ja: Überschrift „Gelsenkirchen“. | Ja: Die Legende erklärt den Bezug (die violetten Punktwolken bleiben unerklärt). | Nein: nichts Fremdes vorher. | Nein: kein Widerspruch. |
| Miete_in_Hamburg_Altona_Rechner.png | Ja: 10,5 € je m² nettokalt. | Ja: Hinweis „Bestandsmieten, keine Angebotsmieten“, dazu Vergleich mit Hamburg und Deutschland. | Ja: Der Ort ist genau benannt (Paul-Nevermann-Platz, 1-km-Zelle). | Ja: Die Legende hat eine Farbskala für die Miete im 1-km-Gitter. | Nein: Der Fokuskasten bleibt beim Thema. | Nein: kein Widerspruch. |
| Miete_in_Hamburg_Altona_iPhone_13.png | Ja: 10,5 € je m² in der Antwortbox. | Ja: Einheit und Art der Miete. | Ja: Überschrift mit dem Platz. | Ja: Farbskala sichtbar. | Nein: Die Legende deckt viel Karte ab, aber nicht die Antwort. | Nein: kein Widerspruch. |
| Wetterwarnung_Dresden_Rechner.png | Ja: keine Warnung für die Gemeinde. | Ja: klare Fehlanzeige. | Ja: Gilt für die Gemeinde Dresden. | Ja: Die Legende sagt, dass Warnungen für die ganze Gemeinde gelten. | Nein: Biowetter gehört zum Wetter. | Nein: kein Widerspruch. |
| Wetterwarnung_Dresden_iPhone_13.png | Ja: Fehlanzeige in der Antwortbox. | Ja: verständlich. | Ja: Überschrift „Dresden“. | Ja: Legende wie am Rechner. | Nein: nichts Fremdes. | Nein: kein Widerspruch. |
| Hochwasser_Passau_Rechner.png | Ja: keine Gefahrenfläche am Punkt, dazu der Pegel. | Ja: Die Einschränkung zu Starkregen ist erklärt. | Ja: Die Antwort sagt „am Punkt“, die Nadel ist sichtbar. | Nein: Fast die ganze deutsche Seite ist olivfarben überlagert, ohne Farbschlüssel für Gefahrenflächen. | Nein: Der Fokuskasten bleibt beim Thema. | Nein: Im Bild ist kein Widerspruch belegbar. |
| Hochwasser_Passau_iPhone_13.png | Ja: Fehlanzeige mit Erläuterung. | Ja: verständlich. | Ja: Nadel direkt an der Donau. | Nein: Olivfläche und blau schraffierte Flächen haben keinen Schlüssel. | Nein: nichts Fremdes. | Nein: kein belegbarer Widerspruch. |
| Pollenflug_in_Stuttgart_Rechner.png | Ja: keine Belastung bei allen acht Arten. | Ja: verständlich. | Ja: Das Vorhersagegebiet ist genannt. | Nein: Die Olivfläche über Stuttgart und dem Umland hat keine Legende. | Ja: Nach der Luftangabe folgen Hochwasser, Grün und heiße Tage, Pollendetails fehlen. | Nein: kein Widerspruch. |
| Pollenflug_in_Stuttgart_iPhone_13.png | Ja: Antwortbox. | Ja: verständlich. | Ja: Gebiet genannt. | Nein: Olivfläche ohne Schlüssel. | Nein: nichts Fremdes vorher. | Nein: kein Widerspruch. |
| Unfälle_am_Alexanderplatz_Rechner.png | Ja: 172 Unfälle mit Verletzten im Umkreis von 300 m. | Ja: Vergleich je km² mit Berlin und Deutschland. | Ja: „Alexanderplatz, Berlin“, Kreis auf der Karte. | Ja: Unfallsymbole und gestrichelter Umkreis. | Nein: Der Fokuskasten bleibt beim Thema. | Nein: 157 + 15 = 172. |
| Unfälle_am_Alexanderplatz_iPhone_13.png | Ja: Antwortbox. | Ja: Zeitraum und Schwere genannt. | Ja: Überschrift passt. | Ja: Unfallsymbole beschriftet. | Nein: nichts Fremdes. | Nein: kein Widerspruch. |
| Wie_gut_ist_Bergedorf_angebunden__Rechner.png | Ja: 2.039 Abfahrten an 12 Haltestellen. | Ja: Der Vergleich (96,2 % Hamburg) ordnet ein. | Ja: Umkreis von 500 m um den Punkt ist genannt. | Ja: Haltestellen-Symbole beschriftet. | Nein: Der Fokuskasten bleibt beim Thema. | Nein: Zwei Umkreise (500 m und 1 km) stehen nebeneinander, sind aber beschriftet. |
| Wie_gut_ist_Bergedorf_angebunden__iPhone_13.png | Ja: Antwortbox. | Nein: Auf die Frage „wie gut“ kommen nur Rohzahlen, der Vergleich ist abgeschnitten. | Ja: Überschrift mit Umkreis. | Ja: H-Symbole sichtbar. | Nein: nichts Fremdes. | Nein: kein Widerspruch. |
| Kita_in_der_Nähe_Potsdam_Rechner.png | Ja: nächste Kita, 430 m. | Ja: Meter und Anzahl. | Ja: „in der Nähe“ eines Punkts war gefragt. | Nein: Die Legende nennt Krankenhäuser und „Geschäfte, Ärzte, Schulen“, keine Kita; die roten Punkte bleiben unerklärt. | Ja: Im Vergleich stehen Supermarkt, Apotheke und Arztpraxis vor der Kita-Zeile. | Nein: kein Widerspruch. |
| Kita_in_der_Nähe_Potsdam_iPhone_13.png | Ja: Antwortbox. | Ja: verständlich. | Ja: Überschrift „Potsdam“. | Nein: Keine Kita ist als solche markiert. | Nein: nichts Fremdes vorher. | Nein: kein Widerspruch. |
| Ausschreibungen_Tiefbau_Hannover_Rechner.png | Ja: 10 offene Ausschreibungen, nächste Frist. | Ja: verständlich. | Ja: 50 km um Hannover sind genannt. | Ja: Die Legende sagt ausdrücklich, dass es keine Punkte gibt. | Ja: Im Fokuskasten steht zuerst die Bauwettertabelle, die Ausschreibungsliste erst darunter. | Nein: kein Widerspruch. |
| Ausschreibungen_Tiefbau_Hannover_iPhone_13.png | Ja: Antwortbox. | Ja: verständlich. | Ja: „Region Hannover“. | Ja: Die Legende erklärt das Fehlen der Punkte. | Nein: nichts Fremdes vorher. | Nein: kein Widerspruch. |
| Bauwetter_Rostock_Rechner.png | Ja: 2 Tage unter 5 °C. | Ja: Folge für Beton und Mörtel ist genannt. | Ja: Vorhersagepunkt Rostock-Stadt. | Ja: Die Legende sagt, die Vorhersage gilt für den markierten Ort. | Nein: Die Wettertabelle steht vor den Bauaufträgen. | Nein: Die Tabelle zeigt genau zwei Tage mit „unter 5 °C“. |
| Bauwetter_Rostock_iPhone_13.png | Ja: Antwortbox. | Ja: verständlich. | Ja: Überschrift „Rostock“. | Ja: Legende vorhanden. | Nein: nichts Fremdes. | Nein: kein Widerspruch. |
| Grundwasser_Hamburg_Wilhelmsburg_Rechner.png | Ja: Flurabstand 2,0 bis 3,0 m. | Ja: „also so tief steht das Grundwasser“ erklärt den Begriff. | Ja: „Wilhelmsburg, Hamburg“. | Nein: Die Legende nennt Georisiken und Bergbau, zum Grundwasser zeigt die Karte nichts. | Ja: Der Fokuskasten „Baugrund, Grundwasser, Altlasten“ zeigt Bauwetter und Bauaufträge. | Nein: kein Widerspruch. |
| Grundwasser_Hamburg_Wilhelmsburg_iPhone_13.png | Ja: Antwortbox. | Ja: Erklärung dabei. | Ja: Überschrift passt. | Nein: Die Legende nennt Georisiken, im Bild ist nichts davon zu sehen. | Nein: nichts Fremdes vorher. | Nein: kein Widerspruch. |
| Bebauungsplan_Frankfurt_Sachsenhausen_Rechner.png | Ja: kein Bebauungsplan in Kraft laut Dienst. | Nein: § 34 und § 35 werden beide genannt, ohne zu sagen, welcher hier gilt. | Ja: „Sachsenhausen, Frankfurt am Main“. | Nein: Vier Ebenen mit ähnlichen Schraffuren liegen übereinander, und eine Fläche an der Nadel ist nicht zuzuordnen. | Ja: Statt Flurstück und Denkmal folgen Wetter, Wind und Pegel. | Ja: Unter „6,8 °C“ steht „Regen“, daneben „0,0 mm Regen in der letzten Stunde“. |
| Bebauungsplan_Frankfurt_Sachsenhausen_iPhone_13.png | Ja: Antwortbox. | Nein: Ob § 34 oder § 35 gilt, bleibt offen. | Ja: Überschrift passt. | Nein: Die Legende deckt die halbe Karte ab, die Schraffuren sind nicht zuzuordnen. | Nein: nichts Fremdes vorher. | Nein: kein Widerspruch sichtbar. |
| Solarpark_bei_Jüterbog_Rechner.png | Ja: Die Zelle liegt in der Flächenkulisse, kein Ausschluss. | Nein: „Zelle“, „Flächenkulisse“ und „EEG“ sind Fachbegriffe ohne Erklärung. | Nein: Die Angabe gilt für die Zelle in der Ortsmitte, gefragt war „bei Jüterbog“. | Nein: Grüne, olivfarbene und dunkle Flächen haben keinen Farbschlüssel. | Ja: Statt weiterer Prüfpunkte folgen Wetter und ein Pegel in 25 km Entfernung. | Nein: kein Widerspruch. |
| Solarpark_bei_Jüterbog_iPhone_13.png | Ja: Antwortbox. | Nein: dieselben Fachbegriffe. | Nein: Überschrift „Jüterbog“ für eine einzelne Zelle in der Ortsmitte. | Nein: kein Farbschlüssel. | Nein: nichts Fremdes vorher. | Nein: kein Widerspruch. |
| Wohnbau_Flächennutzungsplan_Rieseby_Rechner.png | Ja: Fehlanzeige „kein Flächennutzungsplan im Dienst“. | Nein: Was „im Dienst“ heißt, bleibt offen. | Ja: „Rieseby“ mit Nadel. | Ja: Die Legende sagt, die Prüfung gilt für den Punkt und Bebauungspläne gibt es im Menü. | Nein: Der Fokuskasten bleibt beim Thema. | Nein: kein Widerspruch. |
| Wohnbau_Flächennutzungsplan_Rieseby_iPhone_13.png | Ja: Antwortbox. | Nein: „im Dienst“ und „nicht offen“ sind unverständlich. | Ja: Überschrift „Rieseby“. | Ja: Legende vorhanden. | Nein: nichts Fremdes. | Nein: kein Widerspruch. |
| Rechenzentrum_bei_Frankfurt_Griesheim_Rechner.png | Ja: Umspannwerke in 0,6 km und 1,2 km. | Nein: „Kein geprüfter Ausschluss“ und „nicht offen“ sind Fachsprache. | Ja: Der Ort ist benannt (Übergabebahnhof). | Nein: Die Legende nennt Umspannwerke, im Bild ist keins zu sehen. | Nein: Der Fokuskasten bleibt beim Thema. | Nein: kein Widerspruch. |
| Rechenzentrum_bei_Frankfurt_Griesheim_iPhone_13.png | Ja: Antwortbox. | Nein: dieselbe Fachsprache. | Ja: Überschrift mit Bahnhof. | Nein: Kein Umspannwerk-Symbol zu sehen, nur Gleise. | Nein: Die dreizeilige Überschrift ist ortsbezogen. | Nein: kein Widerspruch. |
| Fahrraddiebstahl_Berlin_Kreuzberg_Rechner.png | Ja: 55 Diebstähle in 12 Monaten. | Ja: Vergleich je km² mit Berlin. | Ja: Planungsraum Wassertorplatz ist genannt, die Legende sagt „Teil des Stadtteils“. | Ja: Die Legende erklärt den Bezug zum Punkt. | Nein: Der Fokuskasten bleibt beim Thema. | Nein: 0,389 km² und 0,4 km² sind eine Rundung. |
| Fahrraddiebstahl_Berlin_Kreuzberg_iPhone_13.png | Ja: Antwortbox. | Ja: Vergleich mit Berlin. | Ja: Planungsraum genannt. | Ja: Legende vorhanden. | Nein: nichts Fremdes. | Nein: kein Widerspruch. |
| Aufzug_Hamburg_Hauptbahnhof_Rechner.png | Nein: Statt des Aufzugzustands steht „Der Zugang zum Dienst der DB ist noch nicht eingerichtet“. | Nein: Diese Systemmeldung sagt einem Laien nichts. | Ja: „Hamburg Hauptbahnhof“. | Ja: Haltestellen sind beschriftet. | Ja: Danach folgen Hochwasser, Grün und heiße Tage statt Aufzügen. | Nein: kein Widerspruch. |
| Aufzug_Hamburg_Hauptbahnhof_iPhone_13.png | Nein: dieselbe Systemmeldung. | Nein: unverständlich. | Ja: Überschrift passt. | Ja: Haltestellen. | Nein: Vor der Meldung steht nichts Fremdes. | Nein: kein Widerspruch. |
| Luftbild_Dortmund_Innenstadt_Rechner.png | Ja: Luftbild NRW vorhanden, 13 frühere Jahrgänge seit 1952. | Ja: weitgehend verständlich, nur „DOP“ bleibt unerklärt. | Ja: „Innenstadt Ost, Dortmund“. | Ja: Luftbild ist sichtbar und beschriftet. | Nein: Der Fokuskasten bleibt beim Thema. | Nein: Das Vorschaubild hat ein schwarzes Feld unten rechts, ist aber kein Widerspruch. |
| Luftbild_Dortmund_Innenstadt_iPhone_13.png | Ja: Antwortbox. | Ja: verständlich. | Ja: Überschrift passt. | Ja: Luftbild ist sichtbar. | Nein: nichts Fremdes. | Nein: kein Widerspruch. |
| Abgeordnete_Wahlkreis_Leipzig_Rechner.png | Ja: Wahlkreis 152 mit Abgeordneten, dazu der Landtag. | Ja: Parteien und Mandatsart sind genannt. | Ja: Die Legende sagt, dass der Wahlkreis am Punkt gilt. | Nein: Die weiße Umrandung ist dieselbe wie im Schulbild und keine Wahlkreisgrenze; eine Wahlkreisgrenze ist nicht zu sehen. | Nein: Der Fokuskasten bleibt beim Thema. | Nein: kein Widerspruch. |
| Abgeordnete_Wahlkreis_Leipzig_iPhone_13.png | Ja: Antwortbox. | Ja: verständlich. | Ja: Hinweis auf mehrere Wahlkreise. | Nein: keine Wahlkreisgrenze zu sehen. | Nein: nichts Fremdes. | Nein: kein Widerspruch. |
| Fahrzeit_zur_Notaufnahme_in_Prenzlau_Rechner.png | Ja: 8,4 Minuten im Mittel der Gemeinde. | Ja: Vergleich mit Kreis und Deutschland. | Ja: Gemeindemittel ist ausdrücklich genannt. | Ja: Die Legende sagt, nicht vom Punkt aus gerechnet. | Nein: Die Tabelle passt zum Thema. | Nein: kein Widerspruch. |
| Fahrzeit_zur_Notaufnahme_in_Prenzlau_iPhone_13.png | Ja: Antwortbox. | Ja: Vergleichswerte. | Ja: Gemeinde Prenzlau. | Ja: Legende vorhanden. | Nein: nichts Fremdes. | Nein: kein Widerspruch. |
| Gewerbeflächen_in_Grevenbroich_Rechner.png | Ja: 11 freie Flächen, nächste in 2,8 km. | Ja: Fläche und Entfernung. | Ja: Umkreis von 5 km um Grevenbroich. | Ja: Die Legende sagt „Autobahnen hervorheben“ (die Gewerbeflächen selbst zeigt die Karte nicht). | Nein: Der Fokuskasten bleibt beim Thema. | Nein: kein Widerspruch. |
| Gewerbeflächen_in_Grevenbroich_iPhone_13.png | Ja: Antwortbox. | Ja: verständlich. | Ja: Überschrift passt. | Ja: Autobahnen sind beschriftet. | Nein: nichts Fremdes. | Nein: kein Widerspruch. |
| Baustellen_in_München_Rechner.png | Ja: 12 laufende Baustellen in der Nähe. | Ja: Adressen und Daten. | Nein: Gefragt war München, die 12 gelten für einen Umkreis von 1 km um einen nicht benannten Punkt (erst weit unten genannt). | Ja: Gelbe Punkte sind als Baustellen beschriftet. | Nein: Der Fokuskasten bleibt beim Thema. | Ja: „12 in der Nähe“ steht neben „München: 2.366“ in der Kartenlegende; zwei Kästen überlappen, und Text („…eldete Baustellen“) ist verdeckt. |
| Baustellen_in_München_iPhone_13.png | Ja: Antwortbox. | Ja: verständlich. | Nein: „München“ als Überschrift für einen 1-km-Umkreis. | Ja: gelbe Punkte beschriftet. | Nein: Zwei Kästen verdecken die Karte, aber nicht die Antwort. | Nein: kein Widerspruch sichtbar. |
| Marienplatz_1_München_Rechner.png | Ja: Hochwasser, Grün, Hitze, Lärm und Unfälle an der Adresse. | Ja: Vergleichswerte vorhanden. | Ja: Adresse in der Überschrift. | Ja: Die Legende „Punkte in der Stadt“ ist aufgeklappt (die weiße Diagonale bleibt unerklärt). | Nein: nichts Fremdes. | Nein: 85 Unfälle zu 100,2 je km² und Jahr passt. |
| Marienplatz_1_München_iPhone_13.png | Ja: Die Übersicht beginnt direkt. | Ja: verständlich. | Ja: Adresse. | Nein: Die Legende „Punkte in der Stadt ▸“ ist eingeklappt, die farbigen Punkte sind nicht zuzuordnen. | Nein: Der Umschalter „Vor Ort / Für den Bau“ ist Bedienung. | Nein: kein Widerspruch. |
| Bahnhofstraße_10_Kleve_Rechner.png | Ja: Die Übersicht beginnt direkt. | Nein: „4 % Grün in 500 m · WHO-Empfehlung erfüllt“ wirkt widersinnig, weil das Kriterium nicht erklärt wird. | Ja: Adresse. | Ja: Legende aufgeklappt (die weiße Diagonale bleibt unerklärt). | Nein: nichts Fremdes. | Nein: kein belegbarer Widerspruch. |
| Bahnhofstraße_10_Kleve_iPhone_13.png | Ja: Die Übersicht beginnt direkt. | Nein: dieselbe Grünangabe ohne Erklärung. | Ja: Adresse. | Nein: Legende eingeklappt, Punkte nicht zuzuordnen. | Nein: nichts Fremdes. | Nein: kein Widerspruch. |

**Schritt 3**

1. **Aufzug_Hamburg_Hauptbahnhof_Rechner.png und _iPhone_13.png:** Als Antwort steht die Systemmeldung „Der Zugang zum Dienst der DB ist noch nicht eingerichtet“, dazu ein Quellenverweis „DB“, und die Karte zeigt Bushaltestellen. Wer wissen will, ob der Aufzug geht, bekommt keine Auskunft und versteht nicht, warum.
2. **Bodenrichtwert_Mainz_Rechner.png:** Oben steht „Bodenrichtwert 6.535 €/m²“ für „Mainz“. Der Vergleich darunter nennt für Mainz 1.329 €/m² und für „Hier“ ein „–“. Wer nach Mainz fragt, hält den Innenstadtwert einer Kerngebietszone für den Wert der Stadt, und die Tabelle widerspricht der Antwortzeile.
3. **Glasfaser_in_Erfurt_\*, Wie_heizen_die_Häuser_in_Freiburg_\*:** Die Legende sagt „Weiß umrandet: die Gitterzelle, für die die Werte rechts gelten“. Weiß umrandet ist aber ein gemeindegroßes Gebiet. In Freiburg heißt es oben zudem „Umkreis von 300 m“ und darunter „Quadrat von 300 m“. Der Nutzer bezieht 0 % Glasfaser oder 79,5 % Gas auf die ganze Stadt.
4. **Baustellen_in_München_Rechner.png:** „12 laufende Baustellen in der Nähe“ steht neben der Legende „München: 2.366“. Dass „Nähe“ 1 km um einen nicht benannten Punkt bedeutet, steht erst weit unten. Zwei Kästen überlappen und verdecken Text. Wer nach Baustellen in München fragt, bekommt eine Zahl, die um den Faktor 200 von der Stadtzahl abweicht, ohne Erklärung an der Antwort.
5. **Bebauungsplan_Frankfurt_Sachsenhausen_Rechner.png:** Unter „6,8 °C“ steht „Regen“, daneben „0,0 mm Regen in der letzten Stunde“. Die Antwort nennt § 34 und § 35 BauGB, ohne zu sagen, welcher hier gilt. Die Karte legt vier Ebenen mit ähnlichen Schraffuren übereinander. Der Nutzer erfährt nicht, was an der Adresse baurechtlich gilt, und sieht im selben Bild einen Widerspruch.
6. **Grundwasser_Hamburg_Wilhelmsburg_Rechner.png, Hebesatz_Gewerbesteuer_Köln_Rechner.png, Ausschreibungen_Tiefbau_Hannover_Rechner.png, Wie_laut_ist_es_in_der_Kastanienallee_Berlin__Rechner.png, Glasfaser_in_Erfurt_Rechner.png:** Unter „Gesucht: …“ stehen fremde Abschnitte, nämlich Bauwetter, Bauaufträge, Bodenrichtwert und Grundstücksmarkt. Zu Baugrund, Altlasten und Hebesatz kommt dort nichts. Der Fokuskasten verspricht Einzelheiten zur Frage und füllt den sichtbaren Platz mit etwas anderem.
7. **Hochwasser_Passau_\*, Pollenflug_in_Stuttgart_\*, Wie_heizen_die_Häuser_in_Freiburg_\*, Solarpark_bei_Jüterbog_\*:** Große olivfarbene oder grüne Flächen bedecken die Karte ohne Farbschlüssel. Bei Hochwasser und Solarflächen kann der Nutzer nicht ablesen, ob eine Fläche Gefahr oder Eignung bedeutet.
8. **Schulen_in_Leipzig_\*, Bodenrichtwert_Mainz_\*, Rechenzentrum_bei_Frankfurt_Griesheim_\*, Kita_in_der_Nähe_Potsdam_\*, Grundwasser_Hamburg_Wilhelmsburg_\*, Abgeordnete_Wahlkreis_Leipzig_\*:** Die Legende nennt Ebenen, die im Bild nicht zu sehen sind (Schulen, Bodenrichtwertzonen, Umspannwerke, Wahlkreisgrenze) oder die nicht zum Thema passen (Georisiken statt Grundwasser, keine Kita-Markierung). Unerklärt bleiben dafür weiße Umrandungen und violette Punktwolken (Köln, Gelsenkirchen, Rostock, Hannover). Die Karte bestätigt die Antwort nicht.
9. **Solarpark_bei_Jüterbog_\*, Wohnbau_Flächennutzungsplan_Rieseby_\*, Rechenzentrum_bei_Frankfurt_Griesheim_\*, Hebesatz_Gewerbesteuer_Köln_\*:** Die Antworten verwenden „Zelle“, „Flächenkulisse“, „EEG“, „im Dienst“, „kein geprüfter Ausschluss“ und „nicht offen“, oder sie nennen 475 % ohne Vergleichswert. Ein Laie kann daraus kein Ja oder Nein ableiten.
10. **Wohnbau_Flächennutzungsplan_Rieseby_\* gegen die Messtabelle:** Die Tabelle meldet für beide Geräte P1 ✗ und „Erste Antwort: keine“, beide Bildschirmfotos zeigen aber eine Antwortzeile. Zusätzlich ist auf dem iPhone die Karte bei Bebauungsplan_Frankfurt_Sachsenhausen_iPhone_13.png und Baustellen_in_München_iPhone_13.png zum großen Teil von Legenden und Kästen verdeckt (21 % beziehungsweise 16 % Kartenanteil laut Tabelle). Die Messung und das Bild stimmen nicht überein, und auf dem Handy ist die Karte als Beleg kaum sichtbar.

---

## Lauf vom 18. Dezember 2026 (Version 1.173.1)

58 Bildschirmfotos aus `node tools/pruefung/sichtbarkeit.mjs` (29 Fragen × Rechner und iPhone 13) gegen die Produktion. Geurteilt hat ein frisches Modell ohne Vorwissen über das Projekt und ohne Zugriff auf den Code (Claude Sonnet in eigenem Kontext, nur `tools/pruefung/richter.md`, die Tabelle und die Fotos). Das Urteil steht unverändert darunter; die Entscheidung, was daraus folgt, trifft der Nutzer.

---

### Urteil des Richters (Sichtbarkeit), Lauf vom 18.12.2026, Version 1.173.1

Geprüft wurden alle 58 Bildschirmfotos (29 Fragen, je Rechner und iPhone 13) und die Tabelle. Bei R1 bis R4 bedeutet Ja, dass der Punkt erfüllt ist. Bei R5 und R6 bedeutet Ja, dass das Problem vorliegt.

#### Schritt 1: Was die Seite leisten soll

Die Seite soll auf eine Suche wie „Miete in Hamburg-Altona" sofort und ohne Scrollen die zugehörige amtliche Kennzahl nennen, mit Quelle. Die Karte soll zeigen, welches Thema und welcher Ort gemeint sind. Annahmen, die ich dabei treffe:
1. Das gelbe Kästchen oben rechts bzw. oben unter der Karte gilt als „die Antwort".
2. Der Pin sitzt an dem Ort, den der Nutzer meint. Bei einem bloßen Stadtnamen heißt das: in der Stadt, an einem sinnvollen Punkt.
3. Die Karte ist keine Dekoration, sondern soll das gesuchte Thema sichtbar machen (Fokus-Chip und Legende „Auf der Karte").

#### Schritt 2: Prüfpunkte je Bildschirmfoto

**Schulen_in_Leipzig_Rechner.png**
- R1 Ja: „Nächste Schule: Anna-Magdalena-Bach-Schule, 650 m · 39 Schulen im Umkreis von 2 km".
- R2 Ja: Einheit und „Luftlinie" stehen da.
- R3 Ja: Suchfeld und Titel nennen Leipzig, der Pin steht bei „Leipzig".
- R4 Nein: Die Legende nennt „Schulen im Umkreis". Am Pin ist kein Schulpunkt zu sehen, nur weit entfernte violette Punkte.
- R5 Nein.
- R6 Ja: Es stehen 650 m, 648 m (Tabelle) und 652 m (Liste) im Bild. Der Text spricht von „blauen Punkten", die Karte zeigt violette.

**Schulen_in_Leipzig_iPhone_13.png**
- R1 Ja.
- R2 Ja.
- R3 Ja.
- R4 Nein: Auf der Karte ist nur ein violetter Punkt ganz links unten zu sehen.
- R5 Nein.
- R6 Nein: Im Bild steht nur 650 m, die Abweichung liegt unterhalb.

**Bodenrichtwert_Mainz_Rechner.png**
- R1 Ja: „6.535 € je m² Grundstück".
- R2 Nein: In der Tabelle steht in der Spalte „Hier" nur „unten". Daneben stehen 1.329 €/m² und 225 €/m², die nicht erklärt werden und der Zahl 6.535 widersprechen.
- R3 Ja.
- R4 Nein: Die Legende nennt „Bodenrichtwerte (Karten der Länder)", die Karte zeigt keine Werteebene.
- R5 Nein.
- R6 Nein.

**Bodenrichtwert_Mainz_iPhone_13.png**
- R1 Ja.
- R2 Nein: Die Tabelle ist angeschnitten, die Zahl steht ohne Einordnung da.
- R3 Ja.
- R4 Nein: Legende ohne sichtbare Ebene.
- R5 Nein.
- R6 Nein.

**Wie_laut_ist_es_in_der_Kastanienallee_Berlin__Rechner.png**
- R1 Ja: „69 bis 74 dB(A)", WHO-Wert dabei.
- R2 Ja.
- R3 Ja: Der Pin liegt an der Kreuzung Schönhauser Allee.
- R4 Ja: „Straßenlärm 2022", farbige Linien an den Straßen.
- R5 Nein.
- R6 Ja: Der Kasten darunter sagt „unter der Kartierschwelle bis 69 dB(A)", der Kopf sagt „69 bis 74". Der Text nennt „Abstand rund 80 m", der Pin steht aber auf der Fahrbahn.

**Wie_laut_ist_es_in_der_Kastanienallee_Berlin__iPhone_13.png**
- R1 Ja.
- R2 Ja.
- R3 Ja.
- R4 Ja.
- R5 Nein.
- R6 Nein: Der Widerspruch liegt unterhalb.

**Glasfaser_in_Erfurt_Rechner.png**
- R1 Ja: „Glasfaser bis ins Haus: 0 % … mindestens 1.000 Mbit/s über irgendeine Technik: 100 %".
- R2 Nein: „100-m-Zelle" und „irgendeine Technik" werden nicht erklärt. 0 % neben 100 % wirkt widersprüchlich.
- R3 Ja.
- R4 Nein: Die Legende besteht nur aus dem Satz „Weiß umrandet: die Gitterzelle". Es gibt keine Farbskala, und die Zelle ist im Maßstab nicht erkennbar.
- R5 Nein.
- R6 Nein.

**Glasfaser_in_Erfurt_iPhone_13.png**
- R1 Ja.
- R2 Nein.
- R3 Ja.
- R4 Nein: Die weiße Zelle ist nicht zu sehen.
- R5 Nein.
- R6 Nein.

**Hebesatz_Gewerbesteuer_Köln_Rechner.png**
- R1 Ja: „Hebesatz Gewerbesteuer: 475 % (2023)".
- R2 Nein: Es gibt keinen Vergleichswert und keine Erklärung, was „Hebesatz" bedeutet.
- R3 Ja.
- R4 Nein: Der Fokus „Gemeinde" hat keine Legende. Die Karte zeigt violette Punkte und Linien ohne Bezug.
- R5 Nein.
- R6 Nein.

**Hebesatz_Gewerbesteuer_Köln_iPhone_13.png**
- R1 Ja.
- R2 Nein.
- R3 Ja.
- R4 Nein.
- R5 Nein.
- R6 Nein.

**Wie_heizen_die_Häuser_in_Freiburg__Rechner.png**
- R1 Nein: Die Antwort lautet „keine Gebäude mit Wohnraum, oder die Zahlen sind geheim gehalten". Zur Heizart steht nichts da.
- R2 Nein: Die Alternative „oder geheim gehalten" ist mehrdeutig.
- R3 Nein: Der Pin steht auf freiem Feld an der Opfinger Straße am Rieselfeld, nicht im bebauten Freiburg. Das Suchfeld sagt nur „Freiburg".
- R4 Nein: Es gibt keine Legende, nur ein weißes Quadrat auf dunklem Grund.
- R5 Nein.
- R6 Nein.

**Wie_heizen_die_Häuser_in_Freiburg__iPhone_13.png**
- R1 Nein.
- R2 Nein.
- R3 Nein: Der Pin liegt auf einem Feld, „Opfinger Straße" ist im Bild lesbar.
- R4 Nein.
- R5 Nein.
- R6 Nein.

**Arbeitslosigkeit_in_Gelsenkirchen_Rechner.png**
- R1 Ja: „Arbeitslosenquote im Kreis 2025: 15,2 %".
- R2 Ja: Der Vergleich mit Deutschland (6,3 %) steht dabei. Nur „im Kreis" für eine kreisfreie Stadt irritiert.
- R3 Ja.
- R4 Nein: Der Fokus „Zahlen zu Gemeinde und Kreis" hat keine Legende, die Karte zeigt keine Arbeitslosigkeit.
- R5 Nein.
- R6 Nein: Jahre sind gemischt (2025 und 2023), aber ausgewiesen.

**Arbeitslosigkeit_in_Gelsenkirchen_iPhone_13.png**
- R1 Ja.
- R2 Ja.
- R3 Ja.
- R4 Nein.
- R5 Nein.
- R6 Nein.

**Miete_in_Hamburg_Altona_Rechner.png**
- R1 Ja: „10,5 € je m² in der 1-km-Zelle".
- R2 Ja: Die Tabelle zeigt Hamburg 9,2 und Deutschland 7,3, der Hinweis auf Bestandsmieten steht da.
- R3 Ja.
- R4 Nein: Die Legende sagt „Ab der Stadtansicht: Miete im 1-km-Gitter". Im Bild ist kein Gitter zu sehen, nur beige Gebäude. Die Farbskala endet bei 8,8, die Antwort ist 10,5.
- R5 Nein.
- R6 Nein.

**Miete_in_Hamburg_Altona_iPhone_13.png**
- R1 Ja.
- R2 Ja.
- R3 Ja.
- R4 Nein: Die Legende bedeckt die obere Hälfte der Karte, ein Gitter fehlt (Karte laut Tabelle nur 25 %).
- R5 Nein.
- R6 Nein.

**Wetterwarnung_Dresden_Rechner.png**
- R1 Ja: „Keine Wetterwarnung des Deutschen Wetterdienstes für diese Gemeinde."
- R2 Ja.
- R3 Ja.
- R4 Nein: Der Fokus „Wetter, Warnungen, Regen" hat keine Legende und keine Warnflächen.
- R5 Nein.
- R6 Nein.

**Wetterwarnung_Dresden_iPhone_13.png**
- R1 Ja.
- R2 Ja.
- R3 Ja.
- R4 Nein: Der Pin ist teilweise vom Fokus-Chip überdeckt.
- R5 Nein.
- R6 Nein.

**Hochwasser_Passau_Rechner.png**
- R1 Nein: „Pegel Passau (Donau), 0,2 km: kein Hochwasser" beantwortet nicht, ob der Ort gefährdet ist. Der Text verweist selbst auf die Zeile „Am Grundstück", die nicht im Bild steht.
- R2 Nein: „Der nächste Pegel muss nicht an dem Gewässer liegen …" ist für Laien nicht auswertbar.
- R3 Ja.
- R4 Nein: Die Legende nennt „Hochwasser und Wasserschutz", der große olivfarbene Bereich und die schwarze Fläche haben keine Farberklärung.
- R5 Nein.
- R6 Ja: „kein Hochwasser" steht neben dem sichtbaren Pegelwert 448 cm ohne Schwelle. Die Antwort relativiert sich selbst („muss nicht an dem Gewässer liegen"). Für Passau in Bayern heißt es: „liegt nichts vor".

**Hochwasser_Passau_iPhone_13.png**
- R1 Nein.
- R2 Nein.
- R3 Ja.
- R4 Nein: Die olivfarbene Fläche bleibt unerklärt.
- R5 Nein.
- R6 Ja: Die Antwort relativiert sich selbst, wie auf dem Rechner.

**Pollenflug_in_Stuttgart_Rechner.png**
- R1 Ja: „keine Belastung bei allen acht Pollenarten".
- R2 Ja.
- R3 Ja.
- R4 Nein: Es gibt keine Legende, im Süden liegt ein großer unbeschrifteter olivfarbener Bereich.
- R5 Nein.
- R6 Nein.

**Pollenflug_in_Stuttgart_iPhone_13.png**
- R1 Ja.
- R2 Ja.
- R3 Ja.
- R4 Nein.
- R5 Nein.
- R6 Nein.

**Unfälle_am_Alexanderplatz_Rechner.png**
- R1 Ja: „175 Unfälle mit Verletzten im Umkreis von 300 m, … davon 16 mit Getöteten oder Schwerverletzten".
- R2 Ja.
- R3 Ja.
- R4 Ja: Legende „Unfälle", Warnsymbole, gestrichelter Umkreis. Die orangen 3D-Türme sind unerklärt.
- R5 Nein.
- R6 Ja: Der Kopf nennt 175 und 16, der Abschnitt darunter 172 (53+57+62) und 15 Getötete oder Schwerverletzte (0+15).

**Unfälle_am_Alexanderplatz_iPhone_13.png**
- R1 Ja.
- R2 Ja.
- R3 Ja.
- R4 Ja.
- R5 Nein.
- R6 Nein: Im Bild steht nur 175.

**Wie_gut_ist_Bergedorf_angebunden__Rechner.png**
- R1 Nein: Es gibt nur Rohzahlen („1.886 Abfahrten"), keine Einordnung von „gut".
- R2 Nein: Der Kopf nennt keinen Vergleichswert. Der Vergleich steht erst in der Tabelle darunter.
- R3 Ja: Der Pin liegt in einem Wohngebiet, nicht am Bahnhof, aber in Bergedorf.
- R4 Ja: Haltestellen-Symbole und Legende „Haltestellen".
- R5 Nein.
- R6 Ja: „Spieringstraße, 110 m" im Kopf, 112 m in der Liste.

**Wie_gut_ist_Bergedorf_angebunden__iPhone_13.png**
- R1 Nein.
- R2 Nein.
- R3 Ja.
- R4 Ja.
- R5 Nein.
- R6 Nein.

**Kita_in_der_Nähe_Potsdam_Rechner.png**
- R1 Ja: „Nächste Kita: … „Clara Zetkin", 430 m Luftlinie · 32 im Umkreis von 2 km".
- R2 Ja.
- R3 Ja.
- R4 Nein: Die Legende nennt nur „Krankenhäuser" und „Geschäfte, Ärzte, Schulen und mehr". Kitas kommen nicht vor, die roten und violetten Punkte bleiben unklar.
- R5 Nein.
- R6 Ja: Der Kopf nennt 430 m, die Tabelle „Kita … 432 m".

**Kita_in_der_Nähe_Potsdam_iPhone_13.png**
- R1 Ja.
- R2 Ja.
- R3 Ja.
- R4 Nein.
- R5 Nein.
- R6 Nein.

**Ausschreibungen_Tiefbau_Hannover_Rechner.png**
- R1 Ja: „11 offene Ausschreibungen für Tiefbau, Straße, Kanal im Umkreis von 50 km".
- R2 Nein: „VE 2", „LV05" und die nächste Frist betreffen Barsinghausen, nicht Hannover.
- R3 Ja.
- R4 Nein: Der Fokus-Chip hat keine Legende, auf der Karte sind keine Ausschreibungsmarker zu sehen.
- R5 Nein.
- R6 Nein.

**Ausschreibungen_Tiefbau_Hannover_iPhone_13.png**
- R1 Ja.
- R2 Nein.
- R3 Ja.
- R4 Nein.
- R5 Nein.
- R6 Nein.

**Bauwetter_Rostock_Rechner.png**
- R1 Ja: „6 unter 5 °C".
- R2 Nein: Es steht nicht da, dass es sechs Tage sind und was die 5 °C für den Bau bedeuten.
- R3 Ja.
- R4 Nein: Es gibt keine Legende und keine Wetterdarstellung.
- R5 Nein.
- R6 Nein.

**Bauwetter_Rostock_iPhone_13.png**
- R1 Ja.
- R2 Nein.
- R3 Ja.
- R4 Nein.
- R5 Nein.
- R6 Nein.

**Grundwasser_Hamburg_Wilhelmsburg_Rechner.png**
- R1 Ja: „Kleinster Flurabstand … 2,0 – 3,0 m unter Gelände".
- R2 Nein: „Flurabstand" ist ein Fachwort, „kleinster" und „hoher Grundwasserstand" stehen unverbunden da.
- R3 Ja.
- R4 Nein: Die Legende nennt „Georisiken und Bergbau", gesucht war Grundwasser. Im Bild ist keine Ebene zu sehen.
- R5 Nein.
- R6 Ja: Der Text „Die Angaben … werden zusammengestellt" mit Fortschrittsbalken steht neben dem fertigen Ergebnis. Die Legende passt nicht zum Thema.

**Grundwasser_Hamburg_Wilhelmsburg_iPhone_13.png**
- R1 Ja.
- R2 Nein.
- R3 Ja.
- R4 Nein: Im Bild fehlen Fokus-Chip und Legende (P5 der Tabelle ebenfalls Nein).
- R5 Nein.
- R6 Ja: Der Ladebalken „werden zusammengestellt" steht neben der fertigen Antwort.

**Bebauungsplan_Frankfurt_Sachsenhausen_Rechner.png**
- R1 Ja: „Kein Bebauungsplan in Kraft laut Dienst".
- R2 Nein: „§ 34 BauGB / § 35 BauGB" bleiben unerklärt.
- R3 Ja.
- R4 Ja: Die Legende nennt Bebauungspläne, Denkmäler und Flächennutzungspläne. Welche Farbe was bedeutet, fehlt.
- R5 Nein: Darunter steht ein geöffneter Block „Bauwetter für 7 Tage" ohne Bezug zur Frage, die Spalte „unter 5 °C" ist rechts abgeschnitten.
- R6 Ja: Die Karte zeigt blaue Flächen und eine rosa Linie um den Pin, der Text sagt „Kein Bebauungsplan".

**Bebauungsplan_Frankfurt_Sachsenhausen_iPhone_13.png**
- R1 Ja.
- R2 Nein.
- R3 Ja.
- R4 Ja.
- R5 Nein.
- R6 Ja: Die Karte zeigt eine Rasterung rings um den Pin, der Text sagt „Kein Bebauungsplan".

**Solarpark_bei_Jüterbog_Rechner.png**
- R1 Nein: Gefragt war „Solarpark bei Jüterbog", geliefert wird eine Eignungsprüfung einer Fläche.
- R2 Nein: „Flächenkulisse" und „geprüfter Ausschluss greift" sind Fachsprache.
- R3 Ja.
- R4 Ja: Die Legende nennt „Solar-Flächenkulisse" und „Umspannwerke", grüne und gelbe Flächen sind sichtbar.
- R5 Nein.
- R6 Ja: „kein geprüfter Ausschluss greift" steht neben „Überschwemmungs- und Wasserschutzgebiet: Trinkwasserschutzgebiet". Der Pin liegt in der Ortslage.

**Solarpark_bei_Jüterbog_iPhone_13.png**
- R1 Nein.
- R2 Nein.
- R3 Ja.
- R4 Ja.
- R5 Nein.
- R6 Nein: Der Widerspruch liegt unterhalb.

**Rechenzentrum_bei_Frankfurt_Griesheim_Rechner.png**
- R1 Ja: „Kein geprüfter Ausschluss · Umspannwerk ab 110 kV 0,6 km … freie Netzkapazität nicht offen".
- R2 Nein: Die Begriffe „Ausschluss" und „kV" werden nicht erklärt.
- R3 Ja: Das Suchfeld ist abgeschnitten („… Frankfu"), der Titel schreibt „Übergabebahnof".
- R4 Nein: Die Legende nennt „Umspannwerke", im Bild ist kein Umspannwerk-Symbol erkennbar.
- R5 Nein.
- R6 Nein.

**Rechenzentrum_bei_Frankfurt_Griesheim_iPhone_13.png**
- R1 Ja.
- R2 Nein.
- R3 Ja.
- R4 Nein.
- R5 Nein.
- R6 Nein.

**Fahrraddiebstahl_Berlin_Kreuzberg_Rechner.png**
- R1 Ja: „Planungsraum Wassertorplatz: 55 Fahrraddiebstähle angezeigt in den letzten 12 Monaten".
- R2 Nein: „Planungsraum" und „angezeigt" werden nicht erklärt. Verglichen wird ein 0,4-km²-Raum mit dem Mittel „31,2 je Planungsraum", das Dichtevergleich (141,4 gegen 19 je km²) steht erst darunter.
- R3 Nein: Gefragt war Kreuzberg, gezeigt wird ein kleiner Teilraum am Landwehrkanal.
- R4 Nein: Im Bild sind nur Haltestellen (H) und ein weißes Quadrat zu sehen, eine Legende fehlt.
- R5 Nein.
- R6 Nein.

**Fahrraddiebstahl_Berlin_Kreuzberg_iPhone_13.png**
- R1 Ja.
- R2 Nein.
- R3 Nein.
- R4 Nein.
- R5 Nein.
- R6 Nein.

**Aufzug_Hamburg_Hauptbahnhof_Rechner.png**
- R1 Nein: Es steht „Der Zugang zum Dienst der DB ist noch nicht eingerichtet", Aufzüge werden nicht genannt.
- R2 Ja: Der Satz ist verständlich, aber für den Nutzer ohne Nutzen.
- R3 Ja.
- R4 Nein: Der Fokus lautet „Aufzüge am Bahnhof", die Karte zeigt Haltestellen und Linien, keine Aufzüge.
- R5 Ja: Der Legendenkasten „Punkte in der Stadt" mit acht Kategorien belegt die Karte, im Antwortbereich folgen Hochwasser, Grün und Hitze.
- R6 Nein.

**Aufzug_Hamburg_Hauptbahnhof_iPhone_13.png**
- R1 Nein.
- R2 Ja.
- R3 Ja.
- R4 Nein.
- R5 Nein.
- R6 Nein.

**Luftbild_Dortmund_Innenstadt_Rechner.png**
- R1 Ja: Das Luftbild liegt auf der Karte, „13 Jahrgänge, der älteste von 1952" steht im Text.
- R2 Nein: „DOP, 10 cm" ist ein Fachbegriff, das Dropdown ist abgeschnitten („… (DOP, 10 c").
- R3 Ja.
- R4 Ja: Legende „Luftbild und Satellitenbild". Das Luftbild endet an einem harten Rechteckrand, außen ist es verschwommen.
- R5 Nein.
- R6 Nein: Die große schwarze Vorschaufläche rechts mit Ladekringel ist leer.

**Luftbild_Dortmund_Innenstadt_iPhone_13.png**
- R1 Ja.
- R2 Nein.
- R3 Ja.
- R4 Ja.
- R5 Nein.
- R6 Nein.

**Abgeordnete_Wahlkreis_Leipzig_Rechner.png**
- R1 Ja: „Bundestagswahlkreis 152 Leipzig II: Sören Pellmann (Die Linke, Direktmandat)".
- R2 Ja.
- R3 Nein: Leipzig hat mehr als einen Wahlkreis, gezeigt wird nur der am Pin. Dass es einen zweiten gibt, steht nirgends.
- R4 Nein: Der Fokus-Chip hat keine Legende, die Karte zeigt keine Wahlkreisgrenze.
- R5 Nein.
- R6 Nein.

**Abgeordnete_Wahlkreis_Leipzig_iPhone_13.png**
- R1 Ja.
- R2 Ja.
- R3 Nein.
- R4 Nein.
- R5 Nein.
- R6 Nein.

**Fahrzeit_zur_Notaufnahme_in_Prenzlau_Rechner.png**
- R1 Ja: „8,4 Min. im Mittel der Gemeinde Prenzlau (Kreis 14,9 Min., Deutschland 11,1 Min.)".
- R2 Ja: Der Vergleich ist dabei. Der Zusatz „im Mittel der Gemeinde" macht klar, dass es nicht die Adresse ist.
- R3 Ja.
- R4 Nein: Es gibt keine Legende, die türkisen Flächen bleiben unerklärt.
- R5 Nein.
- R6 Nein.

**Fahrzeit_zur_Notaufnahme_in_Prenzlau_iPhone_13.png**
- R1 Ja.
- R2 Ja.
- R3 Ja.
- R4 Nein.
- R5 Nein.
- R6 Nein.

**Gewerbeflächen_in_Grevenbroich_Rechner.png**
- R1 Ja: „16 freie Gewerbeflächen im Umkreis von 5 km".
- R2 Ja.
- R3 Ja.
- R4 Nein: Die Legende nennt nur „Autobahnen hervorheben", Gewerbeflächen sind auf der Karte nicht erkennbar.
- R5 Nein.
- R6 Ja: Die Liste führt dieselben Flächen mit 83.000 m², 90.000 m² und 88.000 m² doppelt auf, einmal unter Grevenbroich und einmal unter Jüchen. Die „16" zählt sie offenbar doppelt.

**Gewerbeflächen_in_Grevenbroich_iPhone_13.png**
- R1 Ja.
- R2 Ja.
- R3 Ja.
- R4 Nein: Die Legende nennt nur „Autobahnen hervorheben", die grünen Punkte sind unerklärt.
- R5 Nein.
- R6 Nein: Die Doppelung liegt unterhalb.

**Baustellen_in_München_Rechner.png**
- R1 Ja: „12 laufende Baustellen und Sperrungen in der Nähe · nächste: Weinstr. 4, 0,1 km, bis 31.03.2027".
- R2 Ja.
- R3 Ja.
- R4 Nein: Das Kästchen sagt „Für dieses Thema gibt es keine eigene Kartenebene; die übrigen Punkte sind ausgeblendet". Die Karte ist aber voller gelber Punkte, dazu ein großes Fenster „Bauprojekte im Verkehr".
- R5 Nein.
- R6 Ja: Der Kasten verneint eine Kartenebene, die Karte zeigt hunderte Punkte. „12 Baustellen" steht neben „München: 2.695" im Legendentext.

**Baustellen_in_München_iPhone_13.png**
- R1 Ja.
- R2 Ja.
- R3 Ja.
- R4 Nein: Zwei Fenster („Auf der Karte", „Bauprojekte im Verkehr") verdecken fast die ganze Karte samt Pin, darunter liegen dichte gelbe Punkte. Die Tabelle nennt nur 12 % Kartenanteil.
- R5 Ja: Beide Fenster liegen vor der Antwort und füllen die Karte fast ganz.
- R6 Ja: Das Fenster verneint eine Ebene, die gelben Punkte sind sichtbar.

**Marienplatz_1_München_Rechner.png**
- R1 Nein: Es wurde nur eine Adresse eingegeben, die erste Karte ist Hochwasser, ein Kurzergebnis fehlt.
- R2 Ja.
- R3 Ja: Der Titel lautet „Thomass-Eck, Marienplatz 1, München".
- R4 Ja: Die Legende „Punkte in der Stadt" zeigt Farben und Punkte.
- R5 Nein.
- R6 Nein.

**Marienplatz_1_München_iPhone_13.png**
- R1 Nein.
- R2 Ja.
- R3 Ja.
- R4 Nein: Die Legende ist zugeklappt („Punkte in der Stadt ▸"), die farbigen Punkte sind unerklärt.
- R5 Nein.
- R6 Nein.

**Bahnhofstraße_10_Kleve_Rechner.png**
- R1 Nein: Es wurde nur eine Adresse eingegeben, die erste Karte ist „Grün: Park ab 1 ha etwa 300 m".
- R2 Nein: „4 % Grün in 500 m" und „WHO-Empfehlung erfüllt" stehen ohne Erklärung nebeneinander.
- R3 Ja.
- R4 Ja.
- R5 Nein.
- R6 Ja: „4 % Grün" und „WHO-Empfehlung erfüllt" wirken widersprüchlich, ohne Erklärung.

**Bahnhofstraße_10_Kleve_iPhone_13.png**
- R1 Nein.
- R2 Nein.
- R3 Ja.
- R4 Nein: Die Legende ist zugeklappt.
- R5 Nein.
- R6 Ja: Dieselbe Aussage wie auf dem Rechner.

#### Schritt 3: Befunde (höchstens zehn, schlimmste zuerst)

1. **Baustellen_in_München_Rechner.png, Baustellen_in_München_iPhone_13.png.**
   - Das Kartenfenster sagt „Für dieses Thema gibt es keine eigene Kartenebene; die übrigen Punkte sind ausgeblendet". Die Karte ist aber voller gelber Punkte.
   - „12 Baustellen" steht neben „München: 2.695" im Legendentext.
   - Auf dem iPhone verdecken zwei Fenster fast die gesamte Karte samt Pin.
   - Der Nutzer weiß nicht, ob 12 oder 2.695 gilt und was die Punkte sind.

2. **Aufzug_Hamburg_Hauptbahnhof_Rechner.png, Aufzug_Hamburg_Hauptbahnhof_iPhone_13.png.**
   - Es gibt keine Antwort, nur die Betreibermeldung „Der Zugang zum Dienst der DB ist noch nicht eingerichtet".
   - Die Karte zeigt nur Haltestellen und die Legende „Punkte in der Stadt", keine Aufzüge.
   - Wer wissen muss, ob der Aufzug geht, erfährt nichts und sieht auf dem Rechner Hochwasser-, Grün- und Hitzekarten.

3. **Wie_heizen_die_Häuser_in_Freiburg__Rechner.png, Wie_heizen_die_Häuser_in_Freiburg__iPhone_13.png.**
   - Der Pin steht auf einem Feld bei der Opfinger Straße, nicht im bebauten Freiburg.
   - Die Antwort „keine Gebäude mit Wohnraum, oder die Zahlen sind geheim gehalten" sagt nichts zur Heizart.
   - Der Nutzer bekommt ein Ergebnis zu einem Ort, den er nicht gemeint hat.

4. **Unfälle_am_Alexanderplatz_Rechner.png.**
   - Der Kopf nennt 175 Unfälle und 16 mit Getöteten oder Schwerverletzten. Darunter stehen 172 Unfälle (53+57+62) und 0 plus 15, also 15.
   - Zwei Zahlen für dieselbe Größe untergraben das Vertrauen in alle anderen Zahlen.

5. **Gewerbeflächen_in_Grevenbroich_Rechner.png.**
   - Dieselben Flächen (83.000, 90.000 und 88.000 m²) stehen doppelt in der Liste, einmal unter Grevenbroich und einmal unter Jüchen.
   - Die „16 freien Gewerbeflächen" sind damit vermutlich überzählt, und ein Unternehmer plant mit einer falschen Menge.

6. **Solarpark_bei_Jüterbog_Rechner.png, Solarpark_bei_Jüterbog_iPhone_13.png.**
   - Gefragt war nach einem Solarpark, die Antwort ist eine Eignungsprüfung.
   - Die Überschrift „kein geprüfter Ausschluss greift" steht neben „Trinkwasserschutzgebiet" bei einem Pin in der Ortslage.
   - „Flächenkulisse" und „Ausschluss" sind für Laien unverständlich.

7. **Schulen_in_Leipzig_Rechner.png.**
   - Die nächste Schule steht mit 650 m im Kopf, 648 m in der Tabelle und 652 m in der Liste.
   - Im Text heißt es „blaue Punkte", die Karte zeigt violette.
   - Der Nutzer findet die Schulen auf der Karte nicht sicher wieder.

8. **Hochwasser_Passau_Rechner.png, Hochwasser_Passau_iPhone_13.png.**
   - „Kein Hochwasser" bezieht sich nur auf den Pegel, die Antwort relativiert sich selbst („muss nicht an dem Gewässer liegen") und verweist auf eine Zeile außerhalb des Bildes.
   - Auf der Karte steht daneben der Pegel mit 448 cm ohne Schwelle, eine große olivfarbene Fläche ist unerklärt.
   - Der Nutzer kann nicht erkennen, ob seine Adresse gefährdet ist.

9. **Wie_laut_ist_es_in_der_Kastanienallee_Berlin__Rechner.png.**
   - Der Kopf sagt „69 bis 74 dB(A)", der Kasten darunter „unter der Kartierschwelle bis 69 dB(A)".
   - Der Text nennt „Abstand rund 80 m", der Pin steht auf der Fahrbahn.
   - Der Nutzer weiß nicht, welcher Wert für ihn gilt.

10. **Karte erklärt das Thema nicht** (Querschnitt): Hebesatz_Gewerbesteuer_Köln_Rechner.png, Arbeitslosigkeit_in_Gelsenkirchen_Rechner.png, Wetterwarnung_Dresden_Rechner.png, Bauwetter_Rostock_Rechner.png, Pollenflug_in_Stuttgart_Rechner.png, Ausschreibungen_Tiefbau_Hannover_Rechner.png, Fahrzeit_zur_Notaufnahme_in_Prenzlau_Rechner.png, Abgeordnete_Wahlkreis_Leipzig_Rechner.png, Fahrraddiebstahl_Berlin_Kreuzberg_Rechner.png, Grundwasser_Hamburg_Wilhelmsburg_iPhone_13.png.
    - Auf diesen Fotos hat der Fokus-Chip keine Legende „Auf der Karte" oder die Legende passt nicht zum Thema. Auf dem Wilhelmsburg-Foto fehlt der Fokus-Chip ganz, auf dem Rechner nennt die Legende „Georisiken" statt Grundwasser.
    - Die Karte zeigt unbeschriftete Flächen, Linien und Punkte (olivfarben, türkis, violett). Der Nutzer sieht auf der Karte nicht, was er gesucht hat.

---

## Früherer Lauf (16. Dezember 2026)

Lauf vom 16. Dezember 2026 gegen die Produktion (Version 1.163.0), 44 Bildschirmfotos aus `node tools/pruefung/sichtbarkeit.mjs`. Geurteilt hat ein frisches Modell ohne Vorwissen über das Projekt und ohne Zugriff auf den Code (Claude Sonnet in eigener Sitzung, nur `tools/pruefung/richter.md`, die Messtabelle und die Fotos). Es ist nicht das Modell, das die Seite baut, aber vom selben Hersteller; eine Prüfung mit einem Modell anderer Herkunft (ChatGPT, Gemini) steht noch aus und gehört als eigener Abschnitt darunter. Inhalt unverändert; die Belege sind zu einer Zeile je Bildpaar zusammengezogen.

Nach dem Urteil, aber vor diesem Eintrag behoben (1.164.0): der Kasten „Woher die Zahlen kommen“ (auf Wunsch des Nutzers auf die Seite Datenlage verlegt), die gemeldete Straße bei Fragen ohne Straße (Altona, Wilhelmsburg), der zugeklappte Abschnitt bei „Arbeitslosigkeit in Gelsenkirchen“ (jetzt offen, Suchfeld der Kennzahlen mit „arbeitslos“ vorbelegt), Knöpfe unter 44 px auf dem Handy. Alles Übrige ist offen; die Entscheidung trifft der Nutzer in `sichtbarkeit-pruefung.md`.

---

**Schritt 1 – In eigenen Worten**

Die Seite soll auf eine kurze Frage mit Ortsbezug (z. B. „Miete in Hamburg-Altona“) sofort eine belegte Zahl oder ausdrückliche Fehlanzeige zu genau diesem Thema und diesem Ort zeigen, die Karte erkennbar auf dieses Thema umschalten und die Zahl mit Quelle und Vergleichswert versehen – für Laien, nicht nur für Fachleute, auf Rechner und Handy ohne Scrollen. Annahmen: (1) Eine Suchanfrage besteht aus Thema + Ort, und der Ort ist der Gemeinde- bzw. Stadtteilmittelpunkt. (2) „Antwort“ heißt der Wert zum gefragten Thema, nicht zu einem Nachbarthema. (3) Die Karte soll das Thema sichtbar machen (Ebene oder Legende), nicht nur einen „Fokus: …“-Hinweis tragen.

**Schritt 2 – Prüfpunkte je Bild**

(R1–R4: Ja = gut; R5, R6: Ja = Mangel vorhanden)

| Bild | R1 | R2 | R3 | R4 | R5 | R6 |
|---|---|---|---|---|---|---|
| Schulen Leipzig Rechner | Ja | Nein | Ja | Ja | Nein | Ja |
| Schulen Leipzig iPhone | Ja | Nein | Ja | Nein | Nein | Ja |
| Bodenrichtwert Mainz Rechner | Nein | Nein | Ja | Ja | Ja | Nein |
| Bodenrichtwert Mainz iPhone | Nein | Nein | Ja | Nein | Ja | Nein |
| Lärm Kastanienallee Rechner | Ja | Nein | Ja | Ja | Nein | Nein |
| Lärm Kastanienallee iPhone | Ja | Nein | Ja | Ja | Nein | Nein |
| Glasfaser Erfurt Rechner | Nein | Nein | Ja | Nein | Nein | Nein |
| Glasfaser Erfurt iPhone | Nein | Nein | Ja | Nein | Nein | Nein |
| Hebesatz Köln Rechner | Nein | Nein | Ja | Nein | Ja | Nein |
| Hebesatz Köln iPhone | Nein | Nein | Ja | Nein | Ja | Nein |
| Heizen Freiburg Rechner | Nein | Nein | Nein | Nein | Nein | Nein |
| Heizen Freiburg iPhone | Nein | Nein | Nein | Nein | Nein | Nein |
| Arbeitslosigkeit Gelsenkirchen Rechner | Nein | Nein | Ja | Nein | Ja | Nein |
| Arbeitslosigkeit Gelsenkirchen iPhone | Nein | Nein | Ja | Nein | Ja | Nein |
| Miete Altona Rechner | Ja | Ja | Ja | Ja | Ja | Nein |
| Miete Altona iPhone | Ja | Ja | Ja | Nein | Ja | Nein |
| Wetterwarnung Dresden Rechner | Ja | Ja | Ja | Nein | Ja | Nein |
| Wetterwarnung Dresden iPhone | Ja | Ja | Ja | Nein | Ja | Nein |
| Hochwasser Passau Rechner | Ja | Ja | Ja | Ja | Nein | Nein |
| Hochwasser Passau iPhone | Ja | Ja | Ja | Nein | Nein | Nein |
| Pollenflug Stuttgart Rechner | Nein | Nein | Ja | Nein | Nein | Ja |
| Pollenflug Stuttgart iPhone | Nein | Nein | Ja | Nein | Nein | Ja |
| Unfälle Alexanderplatz Rechner | Ja | Nein | Ja | Nein | Nein | Nein |
| Unfälle Alexanderplatz iPhone | Ja | Nein | Ja | Nein | Nein | Nein |
| Anbindung Bergedorf Rechner | Ja | Nein | Ja | Ja | Nein | Nein |
| Anbindung Bergedorf iPhone | Ja | Nein | Ja | Ja | Nein | Nein |
| Kita Potsdam Rechner | Ja | Nein | Ja | Nein | Ja | Nein |
| Kita Potsdam iPhone | Ja | Nein | Ja | Nein | Ja | Nein |
| Tiefbau Hannover Rechner | Nein | Nein | Ja | Nein | Ja | Ja |
| Tiefbau Hannover iPhone | Nein | Nein | Ja | Nein | Ja | Ja |
| Bauwetter Rostock Rechner | Ja | Ja | Ja | Nein | Nein | Ja |
| Bauwetter Rostock iPhone | Ja | Ja | Ja | Nein | Nein | Ja |
| Grundwasser Wilhelmsburg Rechner | Nein | Nein | Ja | Nein | Ja | Ja |
| Grundwasser Wilhelmsburg iPhone | Nein | Nein | Ja | Nein | Ja | Ja |
| Bebauungsplan Sachsenhausen Rechner | Nein | Nein | Ja | Ja | Ja | Ja |
| Bebauungsplan Sachsenhausen iPhone | Nein | Nein | Ja | Ja | Ja | Ja |
| Gewerbeflächen Grevenbroich Rechner | Nein | Nein | Ja | Nein | Ja | Nein |
| Gewerbeflächen Grevenbroich iPhone | Nein | Nein | Ja | Nein | Ja | Nein |
| Baustellen München Rechner | Ja | Ja | Ja | Ja | Nein | Ja |
| Baustellen München iPhone | Ja | Ja | Ja | Ja | Nein | Nein |
| Marienplatz 1 Rechner | Nein | Nein | Ja | Ja | Ja | Nein |
| Marienplatz 1 iPhone | Nein | Nein | Ja | Nein | Ja | Nein |
| Bahnhofstraße 10 Kleve Rechner | Ja | Nein | Nein | Ja | Nein | Nein |
| Bahnhofstraße 10 Kleve iPhone | Ja | Nein | Nein | Nein | Nein | Nein |

Belege (je Nein bei R1–R4, je Ja bei R5/R6):

- Leipzig: R2 „Grundschule bis 1 km“ mischt „nächste Schule 648 m“ mit 92,6 % / 73,8 %; Spalte „Deutschland“ rechts abgeschnitten (Handy). R4 (Handy) Kartenstreifen zeigt nur Linien und Ortsnamen, keine Schulen. R6 Oben „648 m“, in der Liste darunter nächste Schule mit 652 m.
- Mainz: R1 Bodenrichtwert „unten“; sichtbare Zahl 1.329 €/m² ist Kaufwert Bauland, laut Text „kein Bodenrichtwert“. R2 Spalten „Hier: unten“ vs. 1.329 / 225 €/m² ohne Erklärung nicht deutbar. R4 (Handy) Streifen zeigt Grenzlinien, keine Bodenrichtwerte. R5 „Woher die Zahlen kommen“ (NRW, Eurostat, Inserate) belegt Platz vor dem Bodenrichtwert.
- Kastanienallee: R2 Pegel „LDEN … 64 bis 69 dB(A)“ ohne Einordnung, ob das laut ist.
- Erfurt: R1 Gezeigt wird „≥ 1.000 Mbit/s“ (Gigabit), nicht Glasfaser. R2 „Hier 100 %“ neben 74,3 / 78,3 % unerklärt. R4 Fenster sagt „Weiß umrandet: die Gitterzelle“, auf der Karte ist nur der große Kreisumriss weiß, keine Netzebene.
- Köln: R1 Kein Hebesatz; nur Bodenrichtwert 3.550 €/m² und Grundstücksmarkt. R2 Keine Antwort. R4 Nur „Fokus: Gemeinde“, violette Punkte unerklärt. R5 Bodenrichtwert und Grundstücksmarkt füllen den Antwortplatz.
- Freiburg: R1 Nur „keine Gebäude mit Wohnraum, oder Zahlen geheim gehalten“, nichts zur Heizart. R2 „oder geheim gehalten“ lässt offen, ob keine Gebäude oder keine Daten. R3 Markierung liegt auf freiem Feld am Stadtrand (Opfinger Str./Rieselfeld), nicht in der Stadt. R4 Keine Heizungsebene, keine Legende.
- Gelsenkirchen: R1 „Mehr Zahlen zu Gemeinde und Kreis“ eingeklappt; keine Arbeitslosenquote. R2 Keine Antwort. R4 Nur „Fokus: Zahlen zu Gemeinde und Kreis“. R5 Hochwasser-, Grün- und Hitzekarten füllen den ersten Bildschirm.
- Altona: R4 (Handy) 7 %-Streifen zeigt nur Pillenschild, keine Farbskala. R5 Kasten „Die Straße Paul-Nevermann-Platz ist in der Karte hell markiert“ vor der Zahl, obwohl niemand nach einer Straße fragte.
- Dresden: R4 Keine Wetterebene/Legende. R5 Biowetter (nicht gefragt) steht vor der Warnung.
- Passau: R4 (Handy) Streifen zeigt gelbe Fläche ohne Legende.
- Stuttgart: R1 Keine Pollenangabe; nur „Luft: mäßig“. R2 „mäßig“ ohne Index/Skala. R4 Olivfarbene Überlagerung nicht erklärt. R6 Etikett „Luft, Pollen, UV“ verspricht Pollen und UV, Antwort enthält keine und sagt das nicht.
- Alexanderplatz: R2 „203 je km² und Jahr“ neben „172 Unfälle“ im Umkreis – Umrechnung von 172 in 203 muss der Nutzer selbst leisten. R4 Text sagt „Die Punkte stehen in der Karte“, im ersten Bildschirm sind keine Unfallpunkte erkennbar (Handy: nur am Rand angeschnitten).
- Bergedorf: R2 Kein „gut/schlecht“, keine Einheit außer „ja, 4.011 Abfahrten“ neben 96,2 / 66,4 %; Spalte „Deutschland“ am Rand beschnitten (Handy).
- Potsdam: R2 „ja, 432 m“ neben 98,7 / 89,9 % – Prozentspalten (Anteil Einwohner) erst im Kleingedruckten erklärt. R4 Legende nennt Krankenhäuser, Geschäfte, Ärzte, Schulen – keine Kitas. R5 Zeilen Supermarkt, Apotheke, Arztpraxis stehen vor der Kita.
- Hannover: R1 „93 Ausschreibungen“ (alle Arten), Filter „Tiefbau“ abgeschnitten am Rand (Rechner); kein Tiefbau-Wert im Bild (Handy). R2 Keine Antwort. R4 Keine Ausschreibungsebene/Legende. R5 7-Tage-Bauwetter-Tabelle steht vor den Ausschreibungen. R6 „unter 5 °C“-Beschriftung passt nicht zu Werten: Do 17.12. „5 bis 8 °C“ ohne Marke, Fr 18.12. „5 bis 8 °C“ mit Marke.
- Rostock: R4 Keine Wetterebene, nur „Fokus: Bauwetter“. R6 So 20.12. „5 bis 6 °C“ trägt Marke „unter 5 °C“.
- Wilhelmsburg: R1 Bauwetter und Bauaufträge, kein Grundwasser/Baugrund/Altlasten. R2 Keine Antwort. R4 Legende „Georisiken und Bergbau“ im Bild nicht als Fläche zu sehen. R5 Bauwetter und Bauaufträge belegen den Antwortplatz. R6 „Die Straße Hamburg-Wilhelmsburg ist in der Karte hell markiert“ – Wilhelmsburg ist ein Stadtteil, keine Straße.
- Sachsenhausen: R1 Bauwetter statt Bebauungsplan. R2 Keine Antwort. R5 Bauwetter und Bauaufträge belegen den Platz. R6 Do 17.12. „5 bis 8 °C“ mit Marke „unter 5 °C“, Sa 19.12. „5 bis 8 °C“ ohne.
- Grevenbroich: R1 Abschnitt „Freie Flächen, Leerstand, Versteigerungen“ eingeklappt; keine Zahl, keine Fehlanzeige im Bild. R2 Keine Antwort. R4 Legende „Autobahnen hervorheben“, nicht Gewerbeflächen. R5 Grundstückskarten (Hochwasser, Grün, Hitze) belegen den Platz.
- München Baustellen: R5 Nein (nichts Fremdes vor der Antwort). R6 (Rechner) Legende sagt „Für dieses Thema gibt es keine eigene Kartenebene; die übrigen Punkte sind ausgeblendet“, zugleich zeigt die Karte Tausende Baustellenpunkte.
- Marienplatz: R1 Nur „Die Angaben werden zusammengestellt“ mit Ladebalken, keine Auskunft. R2 Keine Antwort. R4 (Handy) Streifen zeigt Gebäude ohne Legende. R5 Ladetext und Quellenaufzählung vor leerer Auskunft.
- Kleve: R2 „Park ab 1 ha etwa 300 m … WHO-Empfehlung erfüllt (Deutschland 52,2 %)“ ohne Fachwissen kaum deutbar. R3 Suchfeld und Überschrift nur „Bahnhofstraße 10“; Kleve steht nur klein in der Brotkrumenzeile. R4 (Handy) Streifen zeigt Einzelpunkte ohne Legende.

**Schritt 3 – Befunde, schlimmste zuerst**

1. **Hebesatz_Gewerbesteuer_Köln_Rechner.png / _iPhone_13.png:** Kein Hebesatz; der erste Bildschirm zeigt Bodenrichtwert und Grundstücksmarkt. Wer den Hebesatz sucht, findet ihn nicht und kann nicht erkennen, dass er fehlt.
2. **Arbeitslosigkeit_in_Gelsenkirchen_* und Gewerbeflächen_in_Grevenbroich_*:** Der angeforderte Abschnitt ist eingeklappt; im Bild steht weder Zahl noch Fehlanzeige. Der Nutzer sieht nur Hochwasser/Grün/Hitze und muss erraten, dass hinter dem Pfeil die Antwort steckt.
3. **Grundwasser_Hamburg_Wilhelmsburg_*, Bebauungsplan_Frankfurt_Sachsenhausen_*, Ausschreibungen_Tiefbau_Hannover_*:** Statt der Antwort steht das 7-Tage-Bauwetter mit Bauaufträgen. Wilhelmsburg behauptet zusätzlich „Die Straße Hamburg-Wilhelmsburg ist … markiert“, Hannover zeigt die Gesamtzahl 93 statt Tiefbau; beim Handy ist nichts davon im Bild.
4. **Bodenrichtwert_Mainz_*:** Wert „unten“; die sichtbare Zahl 1.329 €/m² ist ein Kaufwert für Bauland, Text sagt selbst „kein Bodenrichtwert“. Der Nutzer liest die falsche Zahl.
5. **Pollenflug_in_Stuttgart_*:** Etikett „Luft, Pollen, UV“, aber nur „Luft: mäßig“ – keine Pollenangabe, keine Fehlanzeige. Der Nutzer hält „mäßig“ für die Pollenlage.
6. **Wie_heizen_die_Häuser_in_Freiburg__*:** Keine Heizangabe, nur „keine Gebäude mit Wohnraum, oder Zahlen geheim“; Markierung liegt auf Feldern am Stadtrand. Ergebnis passt weder zur Frage noch zu „Freiburg“.
7. **Glasfaser_in_Erfurt_*:** Gezeigt wird Gigabit, nicht Glasfaser; „Hier 100 %“ unerklärt; Karte ohne Netzebene. Der Nutzer liest 100 % als Glasfaser-Abdeckung.
8. **Marienplatz_1_München_* und Bahnhofstraße_10_Kleve_*:** München zeigt nur „wird zusammengestellt“; Kleve nennt die Stadt weder im Suchfeld noch in der Überschrift. Der Nutzer sieht keine Auskunft bzw. weiß nicht, welche Bahnhofstraße 10.
9. **Alle iPhone-Bilder:** Kartenstreifen 7–18 % hoch (Altona 7 %, Wilhelmsburg 8 %), außer dem Pillenschild keine Legende; Tabellen am rechten Rand abgeschnitten (Leipzig „73,8“, Bergedorf); bei Leipzig 648 m vs. 652 m in der Liste. Der Nutzer kann Karte und Zahl nicht zuordnen.
10. **Bauwetter (Rostock, Hannover, Frankfurt) und Baustellen_in_München_Rechner.png:** Die Marke „unter 5 °C“ widerspricht den Werten (Rostock So „5 bis 6 °C“ mit Marke; Hannover Do/Fr gleich „5 bis 8 °C“, nur Fr mit Marke). München-Legende sagt „keine eigene Kartenebene“, während die Karte Tausende Punkte zeigt. Der Nutzer kann Schwelle bzw. Ebene nicht verlässlich lesen.
