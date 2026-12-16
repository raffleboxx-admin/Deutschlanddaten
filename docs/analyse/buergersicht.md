# Bürgersicht: Warum sollte ich das nutzen, und was fehlt mir?

Stand 15. Dezember 2026, Version 1.150.0. Wunsch des Nutzers: die Seite aus dem Blickwinkel eines normalen Bürgers ansehen, ohne Fachwissen und ohne Bauabsicht.

## Methode

- **Rundgang:** Produktion, Rechner (1440 × 900) und iPhone 13.
- **Beispieladresse:** „Fürther Straße 40 Nürnberg“, zusätzlich die Beispielorte der Startseite.
- **Messungen:** Antwortzeiten von `v1/ort` an fünf Orten, Ladezeit der Startseite.
- **Maßstab:** die Fragen von Wohnungssuchenden und Umziehenden aus `docs/recherche/bedarf.md` (1.1 und Rangliste 4.1). Dort steht auch: „Live-Werte sind hier Beiwerk“.

Bewertungen in diesem Text sind Einschätzungen [E]. Gemessenes ist mit [M] markiert.

## Warum ich das nutzen würde

1. **Es beantwortet, was Google und die Immobilienportale nicht beantworten.**
   - An einer Adresse stehen Straßenlärm in dB(A), Hochwasser- und Wasserschutzgebiete, Bodenrichtwert, Bebauungsplan, Denkmal, Gigabit je 100-m-Zelle, Unfälle der letzten drei Jahre im Umkreis, Abfahrten je Werktag und Zensus-Miete.
   - Ein Angebot, das das zusammen zeigt, ist in `docs/recherche/vergleich.md` nicht gefunden worden.
2. **Amtlich und nachprüfbar:** Jede Zahl hat Quelle, Stand und Lizenz.
3. **Ohne Anmeldung, ohne Werbung, ohne Score über Menschen.**
4. **Seit 1.149 und 1.150 gibt es Fokus und Vergleich.**
   - „Unfälle an der Karl-Marx-Allee“ zeigt die Unfälle auf genau dieser Straße.
   - Die Zahl steht neben Kreis und Deutschland.
   - Das ist die Stelle, an der die Seite einer Suchmaschine voraus ist.

## Was mir als Bürger fehlt oder im Weg steht

### A. Die erste Antwort beantwortet nicht meine Frage

**Umgesetzt in 1.150.2** (Wunsch des Nutzers: „Was ich nicht auf Google finde, ist wichtig“): `sumOrdnen()` in `app.js` ordnet die Kurzliste.
- Ganz oben steht eine geltende Warnung.
- Danach folgt „Zu dieser Adresse, aus amtlichen Daten“: Grundstück, Lärm, Bodenrichtwert, Unfälle, Miete, Internet, Mobilfunk, Baustellen.
- Dann „Unterwegs und in der Nähe“.
- Ruhige Momentwerte stehen in einer Zeile „Jetzt“, die sich aufklappen lässt.
- Die Themenknöpfe der Startseite beginnen mit Lärm, Hochwasser, Bodenrichtwert und Bebauungsplan.

- **[M] Was oben steht:** Auf dem Handy sieht man nach der Suche zuerst Karte und Straßennamen. Darunter folgen vier Zeilen, die fast immer „nichts“ sagen:
  - keine Wetterwarnung
  - trocken
  - kein Hochwasser am Pegel
  - kein Pollenflug
- **[M] Was erst danach kommt:** Lärm, Miete, Haltestelle und Unfälle, also das, was über die Adresse entscheidet, folgen erst ab Zeile 8 bis 15 der Kurzliste mit 20 Zeilen.
- **[E]** Wer eine Wohnung prüft, liest „Keine Wetterwarnung“ und hält die Seite für eine Wetter-App.
- **[E] Vorschlag:**
  - Die Kurzliste beginnt mit den dauerhaften Fakten zum Ort: Lärm, Miete, Nahverkehr, Hochwasser und Starkregen am Grundstück, Internet, Nahversorgung, Unfälle.
  - Das Momentane wird zu einer Zeile zusammengefasst („Jetzt: keine Warnung, trocken, Luft gut“). Es rückt nur dann nach oben, wenn wirklich eine Warnung gilt.

### B. Zahlen ohne Einordnung

**Umgesetzt in 1.150.3:** Lärm steht neben den Empfehlungen der WHO, Miete, Unfälle und Internet neben Kreis und Deutschland. **1.155.0:** Abfahrten am Werktag zusätzlich als „rechnerisch etwa alle N Minuten“ (`takt()` in `app.js`: 5 bis 24 Uhr, alle Linien und Richtungen zusammen; unter 20 Fahrten „nur wenige Fahrten am Tag“).

- **[M] Beispiele, mit denen ein Laie nichts anfangen kann:**
  - „Straßenlärm: 55 bis 59 dB(A) über 24 Stunden“: Ist das laut?
  - „47 Unfälle im Umkreis von 300 m“: Ist das viel?
  - „498 Abfahrten am Werktag“: Ist das gut?
- **Was es schon gibt:** Der Vergleich mit Kreis und Deutschland (1.150.0) hilft, aber nur im Fokus und nicht beim Lärm.
- **[E] Vorschlag:** Neben die Zahl eine Einordnung mit amtlichen oder wissenschaftlichen Schwellen, jeweils mit Quelle:
  - Lärm: Empfehlung der WHO von 2018 für Straßenverkehr und Auslösewerte der Lärmsanierung an Bundesstraßen. Beide vor dem Einbau im Wortlaut prüfen.
  - Abfahrten: in „etwa alle N Minuten“ umrechnen.
  - Keine Note: Die Schwelle steht als Fakt da, nicht als Urteil.

### C. Fachwörter

**Teilweise umgesetzt in 1.155.0:** LDEN, Biowetter und ÖPNV-Güteklasse tragen beim Auftreten einen Satz in Alltagssprache; die Gitterzelle war schon erklärt.

- **[M] Beispiele:** LDEN, „Radarzelle“, „Gitterzelle 100 m“, „ÖPNV-Güteklasse“, „Biowetter“, Kürzel wie LHP, BNetzA und DELFI.
- **[E] Vorschlag:** Wo eine Zahl ein Fachwort braucht, steht beim ersten Auftreten ein Satz in Alltagssprache. Die Kürzel bleiben als Quellenverweis.

### D. Die Karte überlädt

- **[M] Was in der Stadtansicht gleichzeitig zu sehen ist:**
  - Warndreiecke der Unfälle, Haltestellen, farbige Einrichtungspunkte, Bahnlinien
  - zwei Legenden, die zusammen etwa ein Viertel der Karte verdecken („Punkte in der Stadt“ und „Amtliche Wetterwarnungen“)
- **[M]** Oben stehen Reiter für Kreiskarten (Wetterwarnungen, Luftqualität, Regenradar), obwohl man gerade eine Adresse ansieht.
- **[E] Vorschlag:**
  - Ohne Fokus zeigt die Stadtansicht nur Grundkarte, Gebäude und den Punkt.
  - Die Kreis-Legende verschwindet, sobald eine Adresse offen ist.
  - Die Kreisreiter erscheinen erst wieder mit „← Deutschland“.

**Umgesetzt in 1.156.0:** An einer Adresse ohne Themen-Fokus sind Unfälle, Energieanlagen, Pegel, Züge und geplante Strecken aus (`RUHIG_AUS` in `app.js`, wirkt über `aus(id)`; Haltestellen, Einrichtungen und Gebäude bleiben). Ein Hinweis im Menü ☰ (`#ebruhig`) sagt das; wer eine dieser Ebenen dort einschaltet, behält sie (`RUHIG_FREI`). Kreislegende, Kreisreiter und Kennzahlwahl verschwinden, solange eine Adresse offen ist (Klasse `.app.adr`), und kommen mit „← Deutschland“ zurück.

### E. Kleine Fehler, die Vertrauen kosten

- **[M] Eingaben gingen verloren:** Wer tippte, bevor das Skript geladen war, oder Enter drückte, während die Suche noch lief, bekam keinen Treffer. Behoben in diesem Schritt (1.150.1): Enter wartet auf die laufende Suche, und schon getippter Text wird gesucht.
- **[M] Wartezeit:** `v1/ort` brauchte 1 bis 3,5 Sekunden, kalt einmal 6,6 Sekunden. Die Seite zeigt so lange nur „…“.
- **[E] Vorschlag:** Die Kurzliste zeilenweise füllen, sobald Teile da sind, oder einen sichtbaren Ladezustand mit Text anzeigen.
- **Umgesetzt in 1.156.0:** Die Einzelabfragen der Kurzliste (Bodenrichtwert, Lärm, Breitband, Wohnlage, Wohnungsmarkt usw.) starten zusammen mit `v1/ort` statt danach (`vorab()` und `holJ()` in `hilfen.js`, Ablage fünf Minuten, jede Adresse wird je Schnittstelle nur einmal gefragt). Bis zur Antwort steht ein Ladebalken mit Text („Die Angaben zu diesem Ort werden zusammengestellt …“). Gemessen am Alexanderplatz: Kurzliste nach rund 2 Sekunden, die Zusatzzeilen kurz danach.
- **[E] Betreiber:** Impressum und Datenschutz sagen „Angaben folgen“. Für einen Bürger ist eine Seite ohne erkennbaren Betreiber schwer einzuschätzen. Das ist die Entscheidung des Nutzers und gehört nicht zu den Aufgaben der Sitzung.

### F. Was als Funktion fehlt (ohne neue Daten)

1. **Zwei oder drei Adressen nebeneinander:** Wer umzieht, vergleicht Wohnung A mit Wohnung B. Die Daten liegen vor. Fehlt nur eine Ansicht mit Spalten und das Merken im Browser; Adressen werden dabei nicht auf dem Server gespeichert.
2. **Einstieg nach Lebenslage statt nach Datensatz** (umgesetzt in 1.155.0: Register `LAGEN` in `app.js`, Knöpfe unter der Suche; die gewählte Lage stellt ihre Zeilen in der Kurzliste als Gruppe „Wichtig, wenn …“ nach oben, „andere Reihenfolge“ hebt das auf; gespeichert nur im Sitzungsspeicher):
   - „Ich suche eine Wohnung“: Lärm, Miete, Nahverkehr, Internet, Nahversorgung, Hochwasser
   - „Ich kaufe ein Haus“: Bodenrichtwert, Bebauungsplan, Denkmal, Hochwasser, Starkregen, Baugrund, Radon, Wärmeplan
   - „Wir haben Kinder“: Schulen, Kitas, Unfälle mit Fußgängern und Rad, Spielplätze aus OpenStreetMap
   - „Ich bin älter oder ohne Auto“: Haltestellen und Takt, Arzt, Apotheke, Krankenhaus

   Das wäre eine Erweiterung der Themenknöpfe auf der Startseite.
3. **Bericht zum Mitnehmen:** Den Bericht zum Drucken gibt es. Er ist für die Besichtigung gedacht, sollte also auch auf dem Handy gut aussehen und den Vergleich enthalten.
   **Umgesetzt in 1.157.0:** `mitnehmen.html` („Zum Mitnehmen“): Zeilen des Vergleichs, Fragen für die Besichtigung aus den Daten, eigene Notizen im Browser, Vergleich mit den gemerkten Adressen, Teilen und Drucken; Einzelheiten in `docs/ortsauskunft.md`.

### G. Was als Daten fehlt (Alltag statt Entscheidung)

Häufige Bürgerfragen, die die Seite heute nicht beantwortet:

| Frage | Lage der offenen Daten [E, vor Einbau prüfen] |
|---|---|
| Wie lange brauche ich zur Arbeit, zum Bahnhof, zum Arzt (Minuten statt Luftlinie)? | **Umgesetzt in 1.158.0** für Bus und Bahn am Werktagmorgen (eigene Rechnung im Browser aus dem DELFI-Fahrplan, bis zu drei Ziele, auch im Vergleich); Fußwege seit 1.161.0 über Straßen und Wege aus OpenStreetMap (auch für die nächsten Einrichtungen), Rad weiter aus der Fußweglänge geschätzt. |
| Wann kommt der Bus jetzt (Echtzeit)? | Bundesweit nicht offen; hvv bewusst nicht gezeigt. |
| Welche Apotheke hat heute Notdienst? | Daten der Apothekerkammern, nicht offen lizenziert. |
| Wann wird der Müll abgeholt? | Je Kommune, teils als offene Kalender (z. B. einzelne Städte), keine einheitliche Quelle. |
| Wie heiß wird es hier im Sommer? | Erledigt in 1.159.0: heiße Tage 1991–2020 (DWD) mit Deutschlandwert, Klimaanalyse NRW, Berlin, Hamburg am Punkt (`v1/gruen`). |
| Wo ist der nächste Park, Spielplatz, das nächste Schwimmbad? | Park und Wald ab 1 ha seit 1.159.0 in der Kurzliste (WHO-Maßstab 300 m); Spielplatz und Schwimmbad seit 1.160.0 (Zeile „Spielen und Baden“). |
| Welche Grundschule ist zuständig (Schulbezirk)? | Einzelne Städte veröffentlichen Schulbezirke offen; nicht angebunden. |
| Was wird nebenan gebaut? | Bebauungspläne in Aufstellung teils vorhanden; Bauanträge nicht offen. |
| Wie hart ist das Trinkwasser? | Je Wasserversorger, uneinheitlich. |
| Spritpreise, Strompreis, Grundversorger | Markttransparenzstelle nur über Anbieter mit Schlüssel; Grundversorger je Netzgebiet. |
| Wahllokal, zuständiges Bürgeramt | Wahllokale nur vor Wahlen und je Gemeinde; Ämter teils über Behördenfinder. |
| Welche Wohnungen und Häuser werden hier gerade angeboten, auch aus Zwangsversteigerung oder Insolvenz? | Inserate der Portale, Wohnungsunternehmen und Länder sowie Zwangsversteigerungstermine dürfen nicht übernommen werden (Recherche `docs/recherche/angebote-2026-12.md`); seit 1.162.0 freie Gewerbeflächen und Leerstand aus den offenen Börsen von Gelsenkirchen, Rhein-Kreis Neuss und Saarland, seit 1.163.0 Baugrundstücke der Gemeinden im Kreis Kleve mit Kaufpreis, für alle Orte Verweise auf Bund und ZVG-Portal. |
| Wie hoch ist das Mietniveau hier im Vergleich (Wohngeld)? | Seit 1.162.0 Wohngeld-Mietenstufe je Gemeinde, geltend und laut Entwurf ab 2027. |

## Rangfolge der Vorschläge [E]

| Rang | Vorschlag | Aufwand | Wirkung für Bürger |
|---|---|---|---|
| 1 | Kurzliste neu ordnen: dauerhafte Fakten zuerst, „Jetzt“ in einer Zeile (A) | klein | Erste Antwort passt zur Frage |
| 2 | Einordnung neben Lärm, Unfällen und Takt (B, erledigt bis 1.155.0), Fachwörter erklären (C, teilweise) | klein bis mittel | Zahlen werden verständlich |
| 3 | Adressen vergleichen (F1), erledigt in 1.151.0 (`vergleich.html`) | mittel | Kernbedarf beim Umzug |
| 4 | Lebenslagen als Einstieg (F2), erledigt in 1.155.0 | klein | Weniger Suchen, mehr Antworten |
| 5 | Ruhigere Stadtkarte ohne Fokus, Kreislegende weg (D), erledigt in 1.156.0 | klein | Karte zeigt das Wichtige |
| 6 | Schnellere Antwort und Ladezustand statt Warten (E), erledigt in 1.156.0 | mittel | Gefühlt schneller |
| 7 | Wegezeiten mit Fahrplan und Fußweg (G), Bus und Bahn erledigt in 1.158.0 | groß | Häufigste offene Frage |
| 8 | Hitze und Stadtgrün (G) | mittel, je Stadt | Wachsende Sorge, Daten nur je Stadt |

Betreiberangaben im Impressum bleiben Sache des Nutzers.
