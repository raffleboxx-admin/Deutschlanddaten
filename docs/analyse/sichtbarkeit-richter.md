# Befund des feindseligen Richters (Prüfung der Sichtbarkeit)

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
