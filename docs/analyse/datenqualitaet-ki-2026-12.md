# Uneinheitliche Datenlage und die Grenzen von KI: dieses Projekt als Anwendungsfall

Stand 20. Dezember 2026. Wunsch des Nutzers: „Schreibe auch irgendwo, dass dies ein super Beispiel ist für nicht einheitliche Datenqualität und dass KI auch nur begrenzt da helfen kann. Recherchiere dazu und mache es extrem valide“, dazu „Analysiere aber auch genau das Projekt als Usecase“.

Auf der Seite stehen eine Kurzfassung in `public/vor-dem-kauf.html` („Warum nicht überall alles da ist“) und der Blogbeitrag `public/blog-was-ki-nicht-herbeischafft.html`.

## Regeln dieser Auswertung

- **Fremde Aussagen** stehen nur mit Fundstelle da, wörtlich zitiert, wo es geht.
  - **[geprüft]**: Seite oder PDF selbst gelesen (Recherche vom 20. Dezember 2026).
  - **[Suche]**: nur aus Suchergebnissen oder Auszügen.
- **Projektzahlen** sind im Repository gemessen. Die Datei steht jeweils dabei; jede Zahl lässt sich dort nachrechnen.
- **Messungen des Projekts sind keine amtlichen Zahlen.**
  - „Kein offener Dienst gefunden“ heißt: Das Projekt hat keinen gefunden, der eine offene Lizenz hat und am Punkt antwortet.
  - Es heißt nicht, dass das Land keine Daten hat. Bayern etwa erteilt Bodenrichtwerte gegen Gebühr.
- **Was nicht belegt ist**, steht am Ende in einer eigenen Liste und wird im Text nicht behauptet.

## 1. Kernaussage

Dieses Projekt will an jeder Adresse in Deutschland dieselben Fragen beantworten: Gilt ein Bebauungsplan? Ist das Haus ein Denkmal? Was kostet der Boden? Gibt es Altlasten? Das gelingt nur teilweise.

**Daten, die eine Stelle für ganz Deutschland herausgibt, sind überall da.** So steht es bei Hochwasser, Breitband, Fahrzeiten und Wasserrecht. **Wo jedes Land oder jede Gemeinde selbst zuständig ist, fehlt die Antwort in vielen Ländern.** Wo es eine Antwort gibt, kommt sie über eigene Dienste, Formate, Koordinatensysteme und Lizenzen.

Eine KI hat dieses Projekt gebaut. Sie hat damit gezeigt, was sie dabei leisten kann und was nicht.

- **Was sie kann:** Dienste suchen, Anbindungen schreiben, Formate angleichen. Das tut sie schnell.
- **Was sie nicht kann:**
  - Daten herbeischaffen, die nicht veröffentlicht sind.
  - Eine Lizenz ändern.
  - Allein entscheiden, ob eine leere Antwort „hier gilt nichts“ heißt oder „der Dienst weiß es nicht“.
- **Wo sie selbst irrt:** Dort, wo sie Lücken mit eigenen Rechnungen oder Behauptungen füllt. Das ist im Projekt mehrfach geschehen. Gefunden haben es Tests und Prüfungen, nicht die KI von sich aus.

## 2. Warum die Datenlage uneinheitlich ist: Zuständigkeit

Die Uneinheitlichkeit hat Gründe im Recht. Sie ist kein Versehen der Verwaltung.

- **Länder als Regel.** Art. 30 GG: „Die Ausübung der staatlichen Befugnisse und die Erfüllung der staatlichen Aufgaben ist Sache der Länder, soweit dieses Grundgesetz keine andere Regelung trifft oder zuläßt.“ https://www.gesetze-im-internet.de/gg/art_30.html [geprüft]
- **Gesetzgebung der Länder.** Art. 70 Abs. 1 GG: „Die Länder haben das Recht der Gesetzgebung, soweit dieses Grundgesetz nicht dem Bunde Gesetzgebungsbefugnisse verleiht.“ https://www.gesetze-im-internet.de/gg/art_70.html [geprüft]
- **Abweichende Länderregeln.** Art. 72 Abs. 3 GG erlaubt sie unter anderem für „die Raumordnung“ und „den Wasserhaushalt (ohne stoff- oder anlagenbezogene Regelungen)“. https://www.gesetze-im-internet.de/gg/art_72.html [geprüft]
- **Bebauungspläne macht die Gemeinde.** § 2 Abs. 1 Satz 1 BauGB: „Die Bauleitpläne sind von der Gemeinde in eigener Verantwortung aufzustellen.“ https://www.gesetze-im-internet.de/bbaug/__2.html [geprüft]
- **Altlasten erfasst jedes Land nach eigener Regel.** § 11 BBodSchG: „Die Länder können die Erfassung der Altlasten und altlastverdächtigen Flächen regeln.“ https://www.gesetze-im-internet.de/bbodschg/__11.html [geprüft]
- **Die Pflicht zu offenen Daten gilt nur für den Bund.** § 12a Abs. 1 EGovG: „Die Behörden des Bundes mit Ausnahme der Selbstverwaltungskörperschaften stellen unbearbeitete maschinenlesbare Daten … bereit.“ https://www.gesetze-im-internet.de/egovg/__12a.html [geprüft]
  - Länder haben eigene Gesetze oder keine. Rheinland-Pfalz etwa hat ein Offene-Daten-Gesetz seit 1. Januar 2026 [Suche]: https://open.rlp.de/fileadmin/open.rlp/Downloads/OpenData/Praesentation_Open_Data_Cafe_2026-04-16.pdf
- **EU-Pflicht nur für einen Teil.** Die Durchführungsverordnung (EU) 2023/138 zu hochwertigen Datensätzen gilt seit 9. Juni 2024. Ihre Kategorie Georaum nennt Verwaltungseinheiten, geografische Bezeichnungen, Adressen, Gebäude und Flurstücke [geprüft, Vortrag GDI-Forum Brandenburg 27.06.2023]: https://geoportal.brandenburg.de/fileadmin/publicdata/gdi-brandenburg/veranstaltungen/2023-06-27_GDI-Forum_2023/2023-06-27_1_Sch%C3%B6nitz_DVO_HVD.pdf
  - Bebauungspläne und Altlasten stehen nicht in dieser Liste.
  - Im Projekt sind Flurstücke in 15 von 16 Ländern angebunden (Abschnitt 3); das passt zu dieser Pflicht.

**Amtliche Stellen sehen das Problem selbst.**

- **Altlasten (Umweltbundesamt).** Die bundesweite Altlastenstatistik (Datei vom 9. November 2026) zählt „Altlastverdächtige Flächen (nach landesspezifischer Definition)“. Niedersachsen meldet 104.028, Hessen 93.121, Nordrhein-Westfalen 31.314 und Hamburg 1.570. Dazu der Satz: „Eine direkte Vergleichbarkeit der in den Ländern erfassten Zahlenwerte für diese Kennzahl ist daher nicht gegeben.“ https://www.umweltbundesamt.de/system/files/medien/384/bilder/dateien/2_Tab_Altlastenstatistik_2026-11-09.pdf [geprüft]
- **Bebauungspläne (Bundesrat).** In der Stellungnahme zur BauGB-Novelle (BT-Drs. 21/7735, Nr. 6) schreibt er: „Unterschiedliche Erfassungstiefen und späte Anwendung führen zu Inkonsistenzen, erschweren den Datenaustausch …“ Zum Aufwand: Die landesweite Nacherfassung alter Bebauungspläne in Sachsen-Anhalt „musste mit rund 3,5 Millionen Euro gefördert werden“. https://dserver.bundestag.de/btd/21/077/2107735.pdf [geprüft]
- **Bodenrichtwerte (BORIS-D).** Das gemeinsame Portal der Länder zeigt die Daten „in einer vom jeweiligen Bundesland festgelegten Informationstiefe“. Pressemitteilung vom 18.10.2022: https://gutachterausschuesse.rlp.de/fileadmin/lvermgeo/pdf/aktuelles/PM_BORIS_D_2022-10-18.pdf [geprüft]
  - Bayern: „Bodenrichtwertauskünfte werden grundsätzlich gegen Gebühr erteilt“. https://www.bayernportal.de/dokumente/leistung/71665115334 [geprüft]
  - Saarland, Nutzungsbedingungen in der archivierten Fassung von 2023: „Untersagt sind insbesondere: … der Aufbau eigener aus BORIS Saarland abgeleiteter Datensammlungen.“ https://geoportal.saarland.de/mediawiki/images/archive/b/ba/20230523123336%21Nutzungsbedingungen_BORIS_Saarland.pdf [geprüft]
- **Normenkontrollrat.** Jahresbericht 2025, BT-Drs. 21/3050: „Nötig ist eine Generalinventur der staatlichen Datenbestände, die verbunden wird mit einheitlichen Standards für Datenqualität und Schnittstellen. Ziel ist ein föderales Datenmanagement, das transparent macht, welche Daten wo vorliegen …“ https://dserver.bundestag.de/btd/21/030/2103050.pdf [geprüft]
- **XPlanung wird erst jetzt Pflicht im Gesetz.**
  - Den Standard für Bebauungspläne hat der IT-Planungsrat 2017 beschlossen (Beschluss 2017/37). Für bestehende Verfahren galten „maximal fünf Jahre“ Übergang. https://www.it-planungsrat.de/beschluss/beschluss-2017-37 [geprüft]
  - Die Pflicht im BauGB (neuer § 2 Abs. 4, BR-Drs. 334/26) hat der Bundestag am 10. Dezember 2026 beschlossen [Suche/Presse].
  - Ob das Gesetz verkündet ist, ist nicht belegt. Im heute abgerufenen § 2 BauGB steht noch nichts dazu [geprüft].
  - Der Entwurf rechnet mit „12.000 Bebauungspläne[n] jährlich“, also neuen Plänen im Jahr (BR-Drs. 334/26, S. 77) [geprüft].

**Einordnung, damit kein schiefes Bild entsteht.** Im europäischen Vergleich gehört Deutschland bei offenen Daten nicht zu den Schlusslichtern. Der Open Data Maturity Report 2025 führt es in der Gruppe „Fast-trackers (87–93 %)“, als „second-largest climber“ mit 11 Prozentpunkten Zuwachs. Der EU-Durchschnitt liegt bei 86 %. https://data.europa.eu/sites/default/files/2025-12/2025_odm_report_7.pdf [geprüft] Das Problem dieses Projekts ist also nicht, dass es zu wenig offene Daten gibt. Es ist, dass sie nicht einheitlich sind.

## 3. Was das Projekt gemessen hat

### 3.1 Wie viele Länder eine Antwort liefern

**Wie gemessen wurde:**
- Prüfschritt Abdeckung (`tools/pruefung/abdeckung.mjs`), Stand 18. Dezember 2026.
- Zwei Prüforte je Land, 64 Themen, 2.048 Abfragen. Datei `public/data/abdeckung.json`.
- Ein Land zählt mit Dienst, wenn an mindestens einem Prüfort ein offener Dienst antwortete, auch mit „hier nichts eingetragen“.
- „nur nicht kommerziell“ ist eigens ausgewiesen.

| Thema | Wer zuständig ist | Länder mit offenem Dienst | Ohne offenen Dienst im Projekt |
|---|---|---|---|
| Hochwassergefahr | Länder, bundesweit gesammelt (BfG) | 16 | – |
| Breitband | Bund (Gigabit-Grundbuch) | 16 | – |
| Fahrzeit zu Hausarzt, Notaufnahme | Bund (Deutschlandatlas) | 16 | – |
| Wasserrecht | Länder, bundesweit gesammelt | 16 | – |
| Flurstück | Länder (Vermessung), EU-Pflicht seit 2024 | 15 | BY (nur als Kartenbild) |
| Luftbild | Länder | 15 | HH (Fremdanteile unter geschlossener Lizenz) |
| Starkregen | Länder | 14 | BW, BY |
| Bebauungsplan | Gemeinden | 11 | BY, HE, NI, SL, ST |
| Bodenrichtwert | Gutachterausschüsse der Länder | 11 | BW, BY, HB, SL, SH |
| Straßenlärm | Länder (EU-Umgebungslärm) | 11 | BW, MV, RP, SH, ST |
| Denkmal | Länder | 10, dazu ST nur nicht kommerziell | BY, MV, RP, SN, TH |
| Landtagswahlkreis (Grenzen) | Länder (Landeswahlrecht); zum Vergleich Bundestag: eine Datei der Bundeswahlleiterin für alle 299 Wahlkreise | 7 (BE, HH, SH, ST, SN, dazu HB und SL aus Kreisen; Messung vom 20.12.2026) | BW, BY, BB, HE, MV, NI, NW, RP, TH: Grenzen nur mit Copyright-Vermerk, ohne Lizenz oder auf Anfrage |
| Grundwasser-Flurabstand | Länder | 5 | 11 Länder |
| Altlasten | Länder (§ 11 BBodSchG) | 1 (NI) | 15 Länder |

**Grenzen der Messung:**
- Bei Bebauungsplänen heißt „Dienst“ in einigen Ländern nur: Einige Gemeinden oder Kreise liefern. Wie viele Pläne fehlen, weiß das Projekt nicht.
- Zwei Prüforte sagen nichts über die Fläche dazwischen.

### 3.2 Was die Uneinheitlichkeit an Arbeit kostet

**Datei `public/data/aufwand.json`, Stand 18. Dezember 2026, gerechnet mit `tools/analyse/aufwand.mjs`.**

| Thema | Fremde Dienste | Code der Anbindung |
|---|---|---|
| Bebauungsplan | 17 | 41,4 KB |
| Bodenrichtwert | 17 | 18,4 KB |
| Flurstück | 16 | 10,3 KB |
| Denkmal | 13 | 28,6 KB |
| Breitband (eine Bundesquelle) | 2 | 4,6 KB |
| Fahrzeiten (eine Bundesquelle) | 1 | 2,7 KB |

**Das ganze Projekt** fragt 101 fremde Rechner an. Es braucht dafür sechs Abfragearten (WMS, WFS, ArcGIS-REST, OGC-API, eigene JSON-Schnittstellen, aufbereitete Dateien), sechs Koordinatensysteme und acht Lizenzarten.

**Föderalismus-Auswertung** (`docs/analyse/foederalismus.md`, Stand 14. Dezember 2026):
- 56 % des Schnittstellen-Codes in `lib/` stehen in 20 Dateien mit Länderweichen.
- 38 % aller Commits betrafen diese Dateien.

### 3.3 Fehlerbilder fremder Dienste, die im Projekt aufgetreten sind

Jedes dieser Fehlerbilder hat im Projekt eine Regel oder Code nach sich gezogen. Dort ist es auch belegt.

1. **Fehlermeldung mit Status 200 (Geoportal Berlin).** Unter Last schickt der Dienst eine Fehlermeldung, meldet aber Erfolg. Ohne Gegenmittel bleibt die Fehlermeldung einen Tag im Zwischenspeicher. Gegenmittel ist der Helfer `geduldig()` in `lib/core.js`, heute an 19 Stellen aufgerufen (Regel in `CLAUDE.md`).
2. **Eine Fehlantwort hängt einen Tag (Denkmalliste NRW, 10. Dezember 2026).** Seitdem gilt die Regel `cacheTtlByStatus` in `CLAUDE.md`.
3. **Schriftzug im Kartenbild (Bodenrichtwerte Rheinland-Pfalz).** Der Dienst druckt Schrift in jedes Kartenbild; vermerkt in `lib/wmskarte.js`.
4. **Gemischte Lizenzen in einem Dienst (Luftbild Hamburg).** Der Dienst enthält Satellitenanteile unter geschlossener Lizenz. Deshalb fehlt Hamburg bei den Luftbildern (`CLAUDE.md`, Abschnitt Luftbild).
5. **Lizenz wechselt zwischen Jahrgängen (Bayern, Parzellarkarte).** Ein älterer Jahrgang steht unter CC BY-ND, der aktuelle unter CC BY 4.0 (`public/quellen.html`).
6. **Dienst fällt aus (Ludwigslust-Parchim).** Der Dienst für Bebauungspläne meldet seit 16. Dezember 2026 einen Datenbankfehler (`docs/entdeckung/bauer.md`).
7. **Gleiche Fläche mehrfach (Gewerbeflächenbörse).** Gemeinsame Industriegebiete stehen je Gemeinde einmal in der Börse. Grevenbroich zeigte 16 statt 11 Flächen (`docs/analyse/sichtbarkeit.md`).
8. **Gastzugang abgelehnt (GENESIS).** Destatis bietet einen öffentlichen Gastzugang an; die Datenbank lehnt ihn ab (Code 15, `CLAUDE.md`).
9. **Unvollständige Vergabedaten.** Ausschreibungen unterhalb der EU-Schwelle sind nur teilweise veröffentlicht (`CLAUDE.md`, `docs/bau.md`).

## 4. Was KI dabei kann, und was nicht

### 4.1 Was die KI hier geleistet hat (gemessen)

- **Umfang.** Vom 8. bis 20. Dezember 2026 entstanden 314 Commits ohne Merges (`git log --no-merges --since=2026-12-08`). Es gibt 73 Schnittstellen-Dateien in `functions/api/v1/` und 127 Quellenkarten in `public/quellen.html`.
- **Suche nach Quellen.** Der Sucher (`tools/entdeckung/suche.py`) hat aus GovData eine Warteschlange von 1.793 Kandidaten gebaut (Stand 18. Dezember 2026, `public/blog-ohne-schluessel.html`).
- **Das Muster.** Die KI ist schnell beim Finden, Anbinden und Angleichen. Wo ein Dienst existiert und offen ist, hat sie ihn meist in einer Sitzung angebunden.

### 4.2 Was sie nicht kann, aus Gründen, die keine Technik löst

1. **Fehlende Daten herbeischaffen.** Für Altlasten fand das Projekt nur in Niedersachsen einen offenen Dienst.
   - Eine KI kann die anderen 15 Kataster nicht öffnen.
   - Raten verbietet die Projektregel „Nichts erfinden: Fehlt eine Quelle, bleibt die Ebene leer und sagt das“ (`CLAUDE.md`).
2. **Eine Lizenz ändern.**
   - Bodenrichtwerte gibt es in Bayern gegen Gebühr.
   - Das Saarland untersagt abgeleitete Datensammlungen.
   - Denkmäler in Sachsen-Anhalt stehen nur unter nicht kommerziellen Bedingungen.
   - Hier entscheidet der Herausgeber, nicht die Technik.
3. **Eine leere Antwort deuten.**
   - „Kein Bebauungsplan“ kann heißen: Hier gilt keiner (dann gilt § 34 oder § 35 BauGB). Es kann auch heißen: Die Gemeinde hat ihre Pläne nicht in den Dienst gegeben.
   - Der Dienst sagt nicht, welches von beiden zutrifft.
   - Die Abdeckungsprüfung trennt deshalb „leer“ von „fehlt“. Die Seite schreibt in solchen Fällen: Bei der Gemeinde nachfragen.
4. **Vergleichbar machen, was nach verschiedenen Regeln gezählt ist.**
   - Die Altlastenzahlen der Länder lassen sich nicht addieren. Das sagt das Umweltbundesamt selbst (Abschnitt 2).
   - Eine KI kann die Zahlen addieren, aber dadurch werden sie nicht vergleichbar.

### 4.3 Wo die KI selbst Fehler gemacht hat (im Projekt belegt)

Das Bundesamt für Sicherheit in der Informationstechnik beschreibt die Gefahr allgemein. Sprachmodelle „erfinden Inhalte bei der Erzeugung ihrer Ausgaben, die weder Teil der Eingabe noch des Trainingsdatensatzes waren (sog. Halluzinieren)“. Und weiter: „… da die generierten Ausgaben zumeist glaubhaft erscheinen …“ (BSI, „Generative KI-Modelle“, Version 2.0, 17.01.2025) https://www.bsi.bund.de/SharedDocs/Downloads/DE/BSI/KI/Generative_KI-Modelle.pdf [geprüft]

Eine begutachtete Studie hat 636 Literaturangaben geprüft. Ergebnis: „55% of the GPT-3.5 citations but just 18% of the GPT-4 citations are fabricated“. Walters & Wilder, Scientific Reports 13 (2023), doi:10.1038/s41598-023-41032-5 [geprüft, Abstract]

Im Projekt:

1. **Eigene Hochrechnung statt amtlicher Zahl.**
   - Die KI hatte den Leerstand je Kreis aus dem 1-km-Gitter selbst hochgerechnet: bundesweit 4,5 % statt der amtlichen 4,33 %, in einzelnen Kreisen bis zu zwei Prozentpunkte daneben.
   - Ersetzt durch die amtliche Tabelle (`public/blog-zweite-hand.html`).
   - Das Muster: Eine Lücke wurde mit einer plausiblen eigenen Rechnung gefüllt.
2. **Falsche Behauptung in einem Bericht.**
   - Der automatische Bauer meldete, die Warteschlange sei „älter als sieben Tage“. Sie war vier Tage alt (`public/blog-ohne-schluessel.html`).
   - Das Muster: eine glaubhafte, falsche Aussage.
3. **Zwei Zahlen für dieselbe Frage.**
   - Antwortzeile und Abschnitt rundeten Koordinaten verschieden.
   - Am Alexanderplatz standen deshalb 175 und 172 Unfälle (`docs/analyse/sichtbarkeit.md`).
   - Gefunden hat das die Prüfung, nicht die KI beim Schreiben.
4. **Arbeit, die nie ankam.**
   - Automatische Sitzungen haben tagelang Beiträge geschrieben und getestet. Sie konnten sie aber nicht hochladen (`public/blog-ohne-schluessel.html`).
   - Die Tests waren grün; was fehlte, merkte erst ein Mensch.

### 4.4 Was im Projekt dagegen hilft

- **Die Regel „Nichts erfinden“.** Jede Zahl braucht Quelle, Stand und Lizenz in der Antwort (`CLAUDE.md`).
- **Feste Zusagen als Test** (`test/zusagen.test.mjs`). Jede Datenantwort trägt Quelle und Lizenz. Falsche Eingaben ergeben einen Fehler statt einer Zahl. Antwortzeile und Ortsauskunft rechnen gleich.
- **Wöchentliche Prüfung gegen die echten Dienste** (`tools/pruefung/abdeckung.mjs`). Sie trennt „Dienst antwortet, hier nichts“ von „kein Dienst“.
- **Ein feindseliger Richter** (`tools/pruefung/richter.md`). Ein frisches Modell bewertet Bildschirmfotos. Das Urteil schreibt danach der Mensch (`docs/analyse/sichtbarkeit-richter.md`).

## 5. Schluss

Das Projekt ist ein brauchbarer Anwendungsfall, weil es dieselbe Frage an 16 Länder und viele Gemeinden stellt und die Antworten misst.

1. **Uneinheitliche Datenlage ist hier messbar.**
   - Themen mit einer Bundesquelle sind in allen 16 Ländern da und brauchen wenige Kilobyte Code.
   - Themen in Länder- oder Gemeindehand fehlen in 5 bis 15 Ländern, wo die Daten nicht offen veröffentlicht sind. Wo sie da sind, brauchen sie bis zu 17 Dienste je Thema.
2. **Die Ursache steht im Recht.** Gründe sind Zuständigkeit, Lizenz und Erfassungsregeln (Art. 30 und 70 GG, § 2 BauGB, § 11 BBodSchG, § 12a EGovG nur für den Bund). Ein Programmierfehler ist es nicht. Amtliche Stellen sagen das selbst (UBA, Bundesrat, Normenkontrollrat).
3. **KI verkürzt die Arbeit an den Rändern, aber sie schließt keine Lücke.**
   - Sie findet und verbindet schneller.
   - Sie kann aber nicht veröffentlichen, was eine Behörde nicht veröffentlicht. Sie kann keine Lizenz ändern und keine nach Landesrecht verschieden gezählten Zahlen vergleichbar machen.
   - Wo sie es versucht, entstehen plausible falsche Zahlen. Das ist im Projekt belegt (Abschnitt 4.3).

## Nicht belegt (wird nicht behauptet)

1. Gesamtzahl der Bebauungspläne in Deutschland und Anteil, der digital oder nach XPlanung vorliegt.
2. Inkrafttreten der BauGB-Novelle mit XPlanung-Pflicht (Zustimmung des Bundesrats, Verkündung).
3. Vollständige Liste der Länder mit Open-Data-Gesetz.
4. Ob die EU-Verordnung 2023/138 Bebauungspläne oder Altlasten verpflichtend erfasst.
5. Genauer Wert und Rang Deutschlands im Open Data Maturity Report 2025 (belegt sind nur Gruppe und Zuwachs).
6. Amtliche Zahl, wie viele Länder ihr Altlastenkataster offen anbieten (nur die Projektmessung).
7. Amtlicher Ländervergleich der Denkmallisten.
8. Wortlaut der Nutzungsbedingungen von BORIS-BW (nur Sekundärhinweis auf Ausschluss gewerblicher Nutzung).
9. Eine Studie, die ausdrücklich zeigt, dass KI fehlende Geodaten erfindet. Belegt ist nur das allgemeine Erfinden von Inhalten und Quellen (BSI, Walters & Wilder) und die Fälle in diesem Projekt.
10. Eine amtliche Schätzung, was eine einheitliche Datenlage in Deutschland einsparen würde. Die Schätzung in `foederalismus.md` gilt nur für dieses Projekt.
