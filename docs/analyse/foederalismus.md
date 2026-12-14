# Was die Zersplitterung der Datenlage kostet

Stand 14. Dezember 2026. Auf Wunsch des Nutzers: Wie viel Aufwand steckt im Projekt nur deshalb, weil dieselbe Angabe in Deutschland von 16 Ländern (und oft von Kreisen und Gemeinden) getrennt veröffentlicht wird, und was würde eine einheitliche Datenlage einsparen? Gemessen ist nur, was im Repo steht. Arbeitsstunden sind nicht erfasst; alle Aussagen über Zeit und Einsparung sind daraus **abgeleitete Schätzungen** und als solche gekennzeichnet.

## Messung im Repo

Projektdauer bis zum Stand: 8. bis 14. Dezember 2026, 219 Commits ohne Merges, 181 Pull Requests.

| Messgröße | Gesamt | davon wegen der Länder | Anteil |
|---|--:|--:|--:|
| Code der Schnittstellen in `lib/` | 633 KB | 352 KB in 20 Dateien mit Länderweichen | 56 % |
| Commits ohne Merges | 219 | 84 an diesen 20 Dateien | 38 % |
| Fremde Rechner, die `lib/` und `functions/` anfragen | 95 | Bodenrichtwert 17, Bebauungsplan 16, Flurstück 16, Boden 15, Lärm 12, Wasserrecht 12, Georisiko 11, Denkmal 11, Wärme 10 | – |
| Recherche in `docs/recherche/` | 1.911 Zeilen | überwiegend Suche je Land, Kreis und Stadt | – |

Die 20 Dateien mit Länderweichen: `altlasten`, `bebauungsplan`, `boden`, `bodenrichtwert`, `bohrungen`, `denkmal`, `flurstueck`, `georisiko`, `grundwasser`, `hamburg`, `immobilienrichtwert`, `klima`, `laerm`, `regionalplan`, `satzungen`, `solar`, `verkehrsmeldungen`, `waerme`, `waermehh`, `wasserrecht` (je `lib/<name>.js`). Dazu kommen Aufbereitungsskripte nur für ein Land (`tools/denkmal_sh`, `tools/regionalplan_nw`, `tools/baustellen_sh`, `tools/baustellen_muc`, `tools/sperrungen_sn`, `tools/waermesh`, `tools/laerm_hh`, `tools/hamburg` und weitere); sie sind in den Zahlen oben nicht enthalten.

Technische Vielfalt, die bei einheitlicher Veröffentlichung entfiele:

- vier Abfragearten: WMS-Abfrage am Punkt (11 Dateien), WFS (13), ArcGIS-REST (11), OGC-API (17), jede mit eigenen Feldnamen
- sieben Koordinatensysteme: EPSG:4326, 4258, 3035, 25832, 25833, 31467 (Gauß-Krüger), 4647
- 28 Stellen mit `geduldig()`, der Wiederholung für Dienste, die unter Last eine Fehlermeldung mit Status 200 schicken
- rund 15 Lizenzfassungen in `quellen.html`, darunter drei Quellen nur für nicht kommerzielle Nutzung mit eigener Bestätigung (`nkBestaetigt`)

## Vergleich gleicher Aufgaben

| Thema | Herausgeber | Code | Länder mit Daten (Prüfung 13.12.2026) |
|---|---|--:|--:|
| Hochwassergefahr | Bund (BfG), ein Dienst | 3,4 KB | 16 |
| Breitband | Bund, ein Dienst | 3,8 KB | 16 |
| Flurstück | Länder | 9,7 KB | 15 |
| Bodenrichtwert | Länder, je eigener Dienst | 17,8 KB | 10 |
| Lärm Straße | Länder | 25,1 KB | 9 |
| Denkmal | Länder und Städte | 26,7 KB | 10 |
| Bebauungsplan | Länder, Kreise, Gemeinden | 38,4 KB | 9 |

Ein Thema über die Länder braucht etwa das Fünf- bis Zehnfache an Code eines Bundesthemas und erreicht trotzdem meist nur 9 bis 10 Länder. Wo Bundesbehörden liefern (DWD, BfG, BKG, Destatis, Bundesnetzagentur), steht in `abdeckung-tabelle.md` durchgehend 16 von 16.

## Schätzung der Einsparung

Annahme: Jedes Länderthema gäbe es als einen bundesweiten Dienst mit einheitlichem Schema, einer Lizenz und einem Koordinatensystem, wie heute Hochwasser oder Radon.

- **Code:** in den Länderthemen rund 80 bis 90 % weniger (heute 352 KB, einheitlich geschätzt 40 bis 70 KB), insgesamt rund 45 bis 50 % weniger Schnittstellencode.
- **Arbeit:** Der Anteil der Commits (38 %) unterschätzt den Aufwand, weil die Recherche je Land, die Lizenzprüfung und verworfene Quellen keinen Code hinterlassen. Geschätzt entfielen 40 bis 50 % der bisherigen Arbeit.
- **Betrieb:** statt rund 95 Rechnern, von denen jeder ausfallen, langsam werden oder seine Adresse ändern kann, etwa 20 bis 25 Dienste. Die montägliche Abdeckungsprüfung müsste keine Ländereigenheiten mehr abfangen.
- **Abdeckung:** Bei der Prüfung vom 13.12.2026 beantwortete die Seite je nach Blickwinkel 65 % (Architekten und Planungsbüros) bis 92 % (Redaktionen und Kommunen) der Kernfragen, für Bauunternehmen 75 % (`abdeckung-tabelle.md`; die Prüfung vom 14.12.2026 zählt mehr Themen je Blickwinkel, darunter solche, die es nur in einzelnen Städten gibt, und kommt auf 65 bis 87 %, Bauunternehmen 73 %). Mit einheitlicher Datenlage wären es nahezu 100 %. Dieser Teil ist mit Arbeit nicht zu erreichen: Wo ein Land nichts oder nichts frei Lizenziertes veröffentlicht (Altlasten 1 von 16, Satzungen 2 von 16), bleibt die Lücke.

## Ursachen

Zuständig sind die Länder (Vermessung und Kataster, Denkmalschutz, Geologie, Wasserrecht, Lärmkartierung), oft Kreise und Gemeinden (Bebauungspläne, Satzungen) und für Bodenrichtwerte die Gutachterausschüsse. Jede Stelle entscheidet selbst über Technik, Schema und Lizenz. Vorgaben gibt es: INSPIRE (seit 2007) schreibt Datenmodelle vor, XPlanung ist Standard für Bebauungspläne, die EU-Durchführungsverordnung 2023/138 verlangt seit Juni 2024 kostenfreie Schnittstellen für hochwertige Datensätze (unter anderem Geodaten, Umwelt, Mobilität). Sie vereinheitlichen aber Format und Zugang, nicht die Veröffentlichung selbst, und werden unterschiedlich umgesetzt.

Den Aufwand trägt nicht nur dieses Projekt: Jeder, der deutschlandweit am Punkt Auskunft geben will, baut dieselben Länderweichen noch einmal.

## Neu messen

```bash
wc -c lib/*.js | tail -1
git log --no-merges --oneline | wc -l
git log --no-merges --oneline -- lib/bodenrichtwert.js lib/bebauungsplan.js … | wc -l   # Dateiliste oben
grep -ohE "https?://[a-z0-9.-]+" lib/*.js -r functions | sort -u | wc -l
```

Blogbeitrag dazu: `public/blog-sechzehnmal.html`. Die Messung je Thema (Dienste, Abfragearten, Koordinatensysteme, Lizenzen, Code, Commits) rechnet seit 14. Dezember 2026 `node tools/analyse/aufwand.mjs` nach `public/data/aufwand.json`; die Seite `datenlage.html` zeigt sie als Tabelle.
