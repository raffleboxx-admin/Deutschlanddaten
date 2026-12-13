# Betrieb, Prüfstand und Fahrplan

Ausgelagert aus `CLAUDE.md` am 13. Dezember 2026, Text unverändert. Nach jeder Änderung in diesem Bereich hier fortschreiben.

- `tools/pipeline/`: die Skripte, mit denen Daten und Seite erzeugt wurden. Sie enthalten feste Pfade der
  Chat-Umgebung (`/home/claude/...`) und sind als Vorlage gedacht, nicht als lauffähige Pipeline.
  `index.html` wurde ursprünglich durch Textersetzung in Stufen erzeugt (basis_index.html -> gen_street.py -> gen_cf.py);
  seit der Aufteilung in `public/app/` wird der Quellcode unmittelbar bearbeitet, die Stufen-Skripte sind nur noch Geschichte.

## Stand der Prüfung (8. Dezember 2026, in Claude Code)

Erledigt, Einzelheiten in der README: Straßenkarte, Leitungen (Ebenennamen stimmen), `live/wetter`, `live/pegel`,
Handy-Darstellung (Sonnenregler verdeckte den Zoom-Knopf, behoben), Lizenzen Wetter und Pegel, Kartenbeschriftung auf Deutsch.

Offen:

1. Deploy: Das Pages-Projekt `lagebild` ist mit diesem GitHub-Repo verbunden und baut bei jedem Push
   (Produktion: `main`, Adresse `lagebild-dah.pages.dev`; jeder andere Branch bekommt eine öffentliche
   Vorschau-Adresse). `wrangler pages deploy` geht aus Cloud-Sitzungen nicht, weil der Proxy den Upload blockiert.
2. Adresssuche (Photon) im Browser prüfen; aus der Cloud-Sitzung nicht erreichbar.
3. Open Infrastructure Map: umgestellt auf die aktuellen Kacheln `map/power` und `map/telecoms`. Der Dienst ist das
   Projekt einer Einzelperson ohne zugesagte Verfügbarkeit; dauerhaft wären eigene Kacheln aus OSM.
4. UBA-Luftdaten: v3 wird am 1. Februar 2027 abgeschaltet, die Seite nutzt v4. Ob die Zeiten im Sommer MEZ oder MESZ
   sind, ist offen (Code rechnet durchgehend mit MEZ).

## Datenabgleich (`.github/workflows/daten.yml`)

Seit 13. Dezember 2026 läuft jede Quelle für sich (`continue-on-error`, im wöchentlichen Schritt je Skript): Fällt eine aus, bleibt ihre alte Datei, die übrigen werden geprüft und gespeichert, und der letzte Schritt „Ausfälle melden“ lässt den Lauf trotzdem rot werden. Anlass: Vom 10. bis 12. Dezember 2026 scheiterten fünf Läufe nacheinander an einer Zeitüberschreitung beim Bekanntmachungsservice, und jedes Mal ging auch das schon Erneuerte (Baustellen, Arbeitsstellen) verloren. Das Alter jeder Datei steht in `/api/status`.

## Reihenfolge, die sich anbietet

1. Deployen und die Liste "Nie geprüft" abarbeiten.
2. (Erledigt: Vollständigkeitshinweis an den Unfall-Ebenen, kleine Fallzahlen, geschätzte Kreise.)
3. (Erledigt, 1 km und 100 m; als Dateiblöcke statt Vektorkacheln.) Zensus als 100-m- oder 1-km-Gitter für echte Nachbarschaftswerte (Quelle: zensus2022.de, Gitterdaten;
   oder das Projekt JsLth/z22data). Als Vektorkacheln (PMTiles auf R2) statt als JSON.
4. Daten aus Originalquellen: BKA (PKS-Kreistabellen), unfallatlas.statistikportal.de (Punktdaten mit
   Koordinaten, also adressgenau nutzbar), Transparenzportal Hamburg (LoD2, Baumkataster, hvv GTFS).
5. Fehlende Themen (erledigt: Bodenrichtwerte in acht Ländern, Einkommen je Kreis, Schulen und Ärzte aus OSM, Schienenlärm, Hochwasser, Luft,
   Breitband; offen: Kaufpreise, Straßenlärm, amtliche Schul- und Arztverzeichnisse). Für Hamburg: Wasser als 3D (Bahnen fahren nach Soll-Fahrplan; Straßenbäume sind als flache Kronen eingebunden; für Körper fehlt die Höhe).
6. Echte Schatten und Dachformen brauchen eine eigene 3D-Ebene (three.js als MapLibre-Custom-Layer);
   ein funktionierender Ansatz mit Sonnenstand und Schattenwurf liegt in `tools/pipeline/hamburg_ausschnitt.py`
   (Datenaufbereitung) und wurde als eigenständige three.js-Seite gebaut.
