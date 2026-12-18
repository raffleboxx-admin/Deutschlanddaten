# Welche Region liefert welche Daten, was fehlt, und wo bringt eine Lücke am meisten?

Stand 13. Dezember 2026. Grundlage ist der Prüfschritt `tools/pruefung/abdeckung.mjs`. Er fragt in jedem Land zwei Orte ab, die Landeshauptstadt und eine ländliche Kleinstadt, und zwar bei allen 38 Themen der Ortsauskunft. Abgefragt wird die Produktion. Das sind 1.216 Abfragen in rund vier Minuten.

Bei der ersten Prüfung meldete kein Dienst einen Fehler. Jedes „fehlt“ ist also eine Lücke, die die Schnittstelle selbst benennt und begründet, und kein Ausfall.

- Die vollständige Matrix je Land und Thema steht in [`abdeckung-tabelle.md`](abdeckung-tabelle.md). Dort stehen auch die Werte je Blickwinkel, die Rangliste der Lücken und jede Lücke mit dem Grund im Wortlaut der Schnittstelle.
- Die Tabelle wird erzeugt und nicht von Hand geändert. Rohdaten: `public/data/abdeckung.json`.
- Neu prüfen: `node tools/pruefung/abdeckung.mjs`. Nur die Tabelle aus den gespeicherten Daten neu schreiben: `--aus-datei`.
- Der Daten-Workflow prüft jeden Montag und schreibt beide Dateien zurück. Ein ✗ dort heißt, dass ein Dienst ausgefallen ist.

Zeichen in der Matrix:

| Zeichen | Bedeutung |
|---|---|
| ✓ | Daten am Punkt |
| ○ | Dienst eingebunden, aber am Punkt nichts erfasst, etwa kein Bebauungsplan oder eine Siedlungsfläche ohne Bodeneinheit |
| NK | nur für nicht kommerzielle Nutzung |
| – | im Land nicht abgedeckt, mit Grund |
| ✗ | Fehler |
| ✓/– | Die zwei Orte eines Landes unterscheiden sich; meist hat nur eine Stadt oder ein Kreis einen eigenen Dienst. |

## Kurzfassung

Nachtrag 18. Dezember 2026, später (1.173.1, 2048 Prüfungen, 2 Fehler beim Bodenkartendienst Schleswig-Holstein): neu „Rechenzentrum: Vorprüfung“ in allen 16 Ländern und „Fahrraddiebstahl im Planungsraum“ nur in Berlin; die Rangliste der Lücken führt Fahrraddiebstahl deshalb weit oben, weil kein anderes Land solche Daten offen anbietet.

Nachtrag 18. Dezember 2026 (1.170.0, Lauf mit 1984 Prüfungen, 0 Fehler): neues Thema „Luftbild des Landes am Punkt“ in 15 von 16 Ländern; Hamburg fehlt, weil seine Luftbildreihe Fremdanteile unter geschlossener Lizenz enthält (dort nur Sentinel-2). Frühere Jahrgänge gibt es nur in Nordrhein-Westfalen.

1. **22 von 38 Themen gibt es überall.** An allen 32 Orten liefern sie Daten:
   - Geologie, Hochwassergefahrenflächen, Radon, Schienenlärm
   - Pollen und UV
   - Ausschreibungen, Arbeitsstellen auf Autobahnen, Energieanlagen in Planung, Anfahrt, Verkehrsstärken, Bauwetter
   - Zensus-Gitter, Gebäude, Breitband, Nahversorgung, Haltestellen, Unfälle, Ladesäulen, Bahnstrecken
   - Gemeindedaten, INKAR, Arbeitsmarkt

   Diese Themen kommen von Bundesstellen oder aus bundesweiten Dateien. Hier ist die Seite gleichmäßig gut. Fast überall vorhanden sind außerdem das Flurstück (15 Länder, ohne Bayern) und Starkregen (14 Länder, ohne Bayern und Baden-Württemberg).
2. **16 Themen hängen am Land, und dort sind die Lücken groß:**

   | Thema | Länder mit Daten |
   |---|---|
   | Altlasten | 1 (Niedersachsen) |
   | Straßenbäume | 1 (Hamburg) |
   | Satzungen | 2 |
   | Grundwasser-Flurabstand | 4 |
   | Wärmeplanung und Erdwärme | 6 |
   | Baustellen der Länder | 6½ |
   | Bebauungspläne | 9 |
   | Straßenlärm | 9 |
   | Georisiken | 9 |
   | Bodenrichtwerte | 10 |
   | Denkmal | 10 |
3. **Am besten abgedeckt sind Berlin, Niedersachsen und Hamburg; am schwächsten Bremen und Mecklenburg-Vorpommern.** In Bremen fehlen Bodenrichtwert, Bebauungsplan, Bodenkarte, Grundwasser, Georisiken, Bohrungen, Altlasten, Wasserrecht, Wärme, Straßenlärm und Baustellen. Für Planer kommt Bremen auf 33 %, Berlin auf 92 %.
4. **Je Blickwinkel** (Anteil der Themen mit Daten, nach Einwohnern gewichtet):

   | Blickwinkel | Abdeckung |
   |---|---|
   | Redaktionen und Kommunen | 92 % |
   | Mieter | 84 % |
   | Energieberater | 76 % |
   | Bauunternehmen | 75 % |
   | Hauskäufer | 71 % |
   | Planungsbüros | 65 % |

   Wer nach dem Ort als Lebensumfeld fragt, bekommt fast überall eine Antwort. Wer nach dem Grundstück als Baufeld fragt, bekommt sie je nach Land nur zur Hälfte bis zu neun Zehnteln.
5. **Die wertvollsten Lücken** gewichten den Bedarf mit der Zahl der Einwohner ohne Daten:

   | Rang | Lücke | Einwohner ohne Daten |
   |---|---|---|
   | 1 | Grundwasser-Flurabstand | 66 Mio. |
   | 2 | Erdwärme und Wärmeplanung | 54 Mio. |
   | 3 | Altlasten | 76 Mio. |
   | 4 | Bebauungsplan | 39 Mio. |
   | 5 | Baustellen der Länder | 51 Mio. |

   Davon lassen sich nach der bisherigen Recherche nur Erdwärme (Nordrhein-Westfalen) und Teile der Bebauungspläne mit offenen Daten schließen. Altlasten und Grundwasser geben die meisten Länder nicht offen heraus.

## Was die Prüfung nicht misst

- **Zwei Orte je Land sind eine Stichprobe.** Ein ✓ in Kiel und Heide beweist nicht, dass jeder Punkt in Schleswig-Holstein Daten hat. Dienste von Städten und Kreisen sieht die Prüfung nur, wenn einer der zwei Orte darin liegt. Die Bebauungspläne von Frankfurt am Main, Freiburg und sechs Kreisen etwa fallen bei Wiesbaden, Alsfeld, Stuttgart, Sigmaringen, München und Cham nicht auf. Für Hessen steht deshalb „–“, obwohl dort fünf Kreise abgedeckt sind.
- **✓ heißt „Daten vorhanden“, nicht „vollständig“.**
  - Bebauungspläne sind nur in sieben Diensten vollständig (Feld `im_dienst_vollstaendig`).
  - Der Unfallatlas ist in manchen Ländern lückenhaft (Feld `vollstaendigkeit`).
  - Bei den Ausschreibungen fehlt ein großer Teil der Vergaben unterhalb der Schwellenwerte.

  Die Vollständigkeit steht jeweils in der Antwort der Schnittstelle, nicht in dieser Matrix.
- **○ zählt als abgedeckt.** Der Dienst hat geantwortet, am Punkt war aber nichts erfasst. Das ist eine Auskunft („kein Plan im Dienst“), aber keine Gewissheit.
- **Pollen** wurden im Dezember geprüft, wenn überall „keine“ Belastung gilt. Ob die Stufen im Frühjahr richtig ankommen, prüft der Lauf im März.

## Blickwinkel: Wer fragt was, und wo bringt es am meisten?

Die sechs Blickwinkel und die Themen, die ihre Fragen beantworten, stehen in `BLICKWINKEL` im Skript. Sie sind eine Setzung nach `docs/recherche/bedarf.md` und `zielgruppen.md`. Die Prozentwerte messen nur, ob Daten da sind, nicht wie wichtig ein Thema für die jeweilige Gruppe ist.

### Hauskäufer und Eigentümer (71 %)

Fragen: Was darf ich hier bauen? Was ist der Boden wert? Steht das Haus unter Denkmalschutz? Droht Hochwasser oder Starkregen? Muss ich mit Altlasten rechnen? Wie werde ich heizen?

- **Gut:** Hochwasser, Starkregen (außer BY und BW), Radon, Schienenlärm und Gebäudebestand sind überall vorhanden. Bodenrichtwert, Denkmal und Flurstück sind in 10 bis 15 Ländern abgedeckt.
- **Lücken:**
  - Bodenrichtwerte in Bayern, Baden-Württemberg, Schleswig-Holstein, Hamburg, Bremen und im Saarland. Das sind 31 Mio. Menschen. Teils verbietet der Herausgeber die Einbindung, teils gibt es nur ein Kartenportal.
  - Altlasten fast überall.
  - Wärmeplanung in zehn Ländern.
- **Wo der Wert liegt:** Die Frage „Wie werde ich heizen?“ ist seit dem Wärmeplanungsgesetz die drängendste neue Frage von Eigentümern. Die Kommunen müssen ihre Wärmepläne bis 2026 (große Städte) bzw. 2028 vorlegen. Die Pläne entstehen gerade, als Dienste von Städten.
  - Jede eingebundene Großstadt beantwortet die Frage für Hunderttausende.
  - Dazu kommt das Zensus-Gebäudegitter, das schon überall Heizungsart und Baujahr der Nachbarschaft zeigt.

### Mieter und Umziehende (84 %)

Fragen: Wie laut ist es? Was gibt es in der Nähe? Wie komme ich weg? Wie schnell ist das Netz? Wie sicher ist der Weg zur Schule?

- **Gut:** Nahversorgung, Haltestellen mit Abfahrten, Breitband, Unfälle, Pollen und Gemeindedaten sind überall vorhanden.
- **Lücken:**
  - Straßenlärm in sieben Ländern, darunter Bayern und Baden-Württemberg.
  - Straßenbäume außerhalb Hamburgs.
- **Wo der Wert liegt:** Straßenlärm ist für Mieter die wichtigste fehlende Zahl. In Bayern liegt sie vor, der Dienst antwortet aber unbeständig. Die Ballungsräume München, Nürnberg und Augsburg wären nach einer mehrtägigen Prüfung möglich (siehe `luecken-2026-12.md`); der ländliche Raum bliebe offen.
  - Straßenbäume sind schön, aber kein Entscheidungsgrund.
  - Für diese Gruppe ist die Seite schon weitgehend „fertig“. Mehr Wert brächte hier eher die Darstellung (kurze Antwort oben) als neue Quellen.

### Bauunternehmen (75 %)

Fragen: Wo gibt es Aufträge? Kann ich morgen arbeiten? Was steckt im Boden? Wie komme ich mit dem Tieflader hin? Wo sperrt die Stadt?

- **Gut:** Ausschreibungen, Bauwetter, Arbeitsstellen auf Autobahnen, Verkehrsstärken, Anfahrt und Bohrungen (13 Länder) sind überall bzw. weitgehend vorhanden.
- **Lücken:**
  - Grundwasser (12 Länder ohne).
  - Altlasten.
  - Baustellen der Länder und Städte: Niedersachsen, Nordrhein-Westfalen, Hessen, Bayern außer München und Ingolstadt, sowie fünf weitere Länder.
- **Wo der Wert liegt:** Für Bauunternehmen entscheidet nicht die Matrix, sondern die **Vollständigkeit der Ausschreibungen**. Sie ist überall ✓, erfasst aber den Großteil der kleineren Vergaben unterhalb der Schwellenwerte nicht (siehe `docs/bau.md`).
  - Ein Auftrag mehr im Umkreis ist für diese Gruppe mehr wert als jede neue Karte.
  - Als zweites bringt der Grundwasserstand am meisten, weil er über Wasserhaltung und Kosten entscheidet.
  - Offen gibt es ihn außer in Hamburg, Berlin, Rheinland-Pfalz und Niedersachsen nur in Brandenburg, als Datei von 273 MB.

### Architekten und Planungsbüros (65 %, am schwächsten)

Fragen: Gilt ein Bebauungsplan, und was setzt er fest? Welche Satzungen gelten (Stellplatz, Erhaltung, Baumschutz)? Wie ist der Baugrund? Steht ein Denkmal in der Nähe? Gibt es ein Wasserschutzgebiet?

- **Gut:** Flurstück, Bodenkarte, Bohrungen, Geologie und Wasserrecht (12 Länder).
- **Lücken:**
  - Satzungen (nur Berlin und Hamburg, dazu einzelne Städte).
  - Bebauungspläne in Niedersachsen, Bayern, Sachsen-Anhalt, Saarland und Bremen.
  - Grundwasser und Georisiken.
- **Wo der Wert liegt:** Der Bebauungsplan ist für diese Gruppe die erste Frage. Offen ist er, wo die Länder XPlanung-Dienste betreiben.
  - Für Hessen und Bayern gibt es Dienste einzelner Kreise nach INSPIRE (`BP_Plan`). Jeder ist klein im Aufwand und deckt einen Kreis ab.
  - Satzungen liegen bei den Gemeinden und sind kaum offen. Dort lohnt sich der Aufwand nur für Großstädte.

### Energieberater und Installateure (76 %)

Fragen: Geht eine Erdwärmesonde? Gibt es ein Wärmenetz oder ist eines geplant? Wie alt und wie beheizt sind die Gebäude im Viertel?

- **Gut:** Gebäudebestand (Zensus) und Energieanlagen sind überall vorhanden. Erdwärme ist in Bayern, Niedersachsen, Sachsen-Anhalt und im Saarland eingebunden, Wärmeplanung in Hamburg, Berlin und Köln.
- **Lücken:**
  - Erdwärme und Wärmeplanung in zehn Ländern, darunter Nordrhein-Westfalen (18 Mio.) und Baden-Württemberg (11 Mio.).
- **Wo der Wert liegt:** **Geothermie Nordrhein-Westfalen** (WMS des Geologischen Dienstes, dl-de/by-2-0, Aufwand klein, Lizenz zu bestätigen) schließt die größte einzelne Lücke dieser Liste mit einem Dienst. Das ist das beste Verhältnis von Aufwand zu Nutzen in dieser Prüfung.

### Redaktionen und Kommunen (92 %)

Fragen: Wie steht die Gemeinde da? Wo wird gebaut und vergeben? Wo passieren Unfälle? Wie ändert sich die Bevölkerung?

- **Gut:** Gemeindedaten, INKAR mit Zeitreihen, Arbeitsmarkt und Insolvenzen, Unfälle und Vergaben sind überall vorhanden.
- **Lücken:** Baustellen der Länder.
- **Wo der Wert liegt:** Diese Gruppe braucht weniger neue Quellen als **Vergleiche und Ausfuhr**: Kreise nebeneinander, Zeitreihen als CSV, die Matrix selbst als Beleg der Datenlage. Die Regionalanalyse und der Lebensqualitäts-Index (`regionen.md`, `lebensqualitaet.md`) gehen in diese Richtung. Die Seite „Datenlage je Land“ (`public/datenlage.html`, seit 14. Dezember 2026) zeigt die Matrix, die Werte je Blickwinkel und den Grund jeder Lücke aus `abdeckung.json`, mit CSV-Ausfuhr.

## Rangliste: Was als Nächstes, nach Wert und Machbarkeit

Die Rangliste „Wert“ in der Tabelle misst den Bedarf: wie viele Blickwinkel ein Thema brauchen, mal wie viele Einwohner ohne Daten sind. Machbarkeit steht in `docs/recherche/luecken-2026-12.md`. Zusammen ergibt sich:

| Nr. | Schritt | Wirkung | Aufwand | Stand der Recherche |
|---|---|---|---|---|
| 1 | Erdwärme Nordrhein-Westfalen in `v1/waerme` | Rang 2 der Lücken; 18 Mio. Einwohner | klein | Dienst bekannt, Lizenz bestätigen |
| 2 | Bebauungspläne weiterer Kreise (INSPIRE `BP_Plan`, Hessen und Bayern) | Rang 4; je Kreis 100.000 bis 400.000 Einwohner | klein je Kreis | Teile geprüft; Kreis Regensburg mit widersprüchlicher Lizenz |
| 3 | Bodenrichtwerte Baden-Württemberg als „nur nicht kommerziell“ | 11 Mio. Einwohner, Hauskäufer | mittel | Herausgeber schließt nur die gewerbliche Nutzung aus; das ist seit 13. Dezember 2026 zulässig. Die Schnittstelle meldet aber „nur Kartenportal, kein abfragbarer Dienst“; zuerst prüfen, ob ein abfragbarer Dienst besteht. |
| 4 | Grundwasser Brandenburg (Datei 273 MB, dl-de/by-2-0) | Rang 1; 2,6 Mio. Einwohner | mittel, Kacheln wie das Zensus-Gitter | Datei bekannt |
| 5 | Straßenlärm Bayern, nur Ballungsräume | Rang 8; München, Nürnberg, Augsburg | mittel, mehrtägige Prüfung | Dienst antwortet unbeständig |
| 6 | Wärmepläne weiterer Großstädte, sobald veröffentlicht | Rang 2; je Stadt 0,5 bis 1,5 Mio. | klein je Stadt | laufend nachsuchen, Pflicht bis 2026/2028 |
| 7 | Straßenbäume Berlin, Köln, Leipzig | Rang 6; 5,4 Mio. Einwohner | klein | geprüft |

**Mit offenen Daten nicht zu schließen**, nach bisheriger Recherche:

| Lücke | Grund |
|---|---|
| Altlasten | in keinem Land offen; die Kataster führen die Kreise |
| Grundwasser in den meisten Ländern | kein Flurabstand oder nur mit Anmeldung |
| Flurstück, Denkmal und Bodenrichtwert in Bayern | gebührenpflichtig, CC BY-ND bzw. nur privat |
| Georisiken Hessen | nur private Nutzung |
| Freie Flächen und Leerstand (`angebote`, seit 1.162.0) | Offene Börsen gibt es nur in Gelsenkirchen, im Rhein-Kreis Neuss, im Saarland und seit 1.163.0 in sechs Gemeinden des Kreises Kleve (Prüfung 15. Dezember 2026: 1 von 32 Orten mit Treffern, 1 abgedeckt ohne Treffer). Die Portale der Länder, des Bundes und der Zwangsversteigerungen verbieten die Weiterverwendung; die Seite verweist dorthin (`docs/recherche/angebote-2026-12.md`). Die Wohngeld-Mietenstufe (`mietenstufe`) ist dagegen überall vorhanden. |
| Starkregen Bayern und Baden-Württemberg | Die Hinweiskarte des BKG soll die Länder bis Ende 2027 enthalten; die Prüfung zeigt, wann sie dazukommen. |

Hier bleibt die Seite ehrlich leer und nennt die Auskunftsstelle. So ist es heute schon umgesetzt.

**Größter Hebel außerhalb der Matrix:** Die Ausschreibungen unterhalb der Schwellenwerte für Bauunternehmen. Sie stehen überall als ✓ und sind trotzdem die größte inhaltliche Lücke der Seite. Sie lassen sich nur über weitere Plattformen der Länder schließen, wie bei vergabe.NRW geschehen.
