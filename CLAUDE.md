# Deutschland Digital Twin (vormals Lagebild Deutschland): Übergabe an Claude Code

Stand 8. Dezember 2026. Dieses Projekt entstand in einer Chat-Sitzung ohne Zugriff auf Behördenserver,
Kartendienste oder Cloudflare. Vieles ist deshalb nur gegen Platzhalter geprüft. Erst lesen, dann bauen.

## Ziel

Ein öffentlich sichtbares Open-Data-Projekt mit echtem Nutzwert: eine Karte, API first, alles auf Cloudflare.
Richtung: ein lebender 3D-Stadtzwilling (Vorbild: Stadtmodell mit amtlichen Gebäuden, Bäumen, Nahverkehr,
Wetter, rund 150 offenen Quellen). Erste Stadt: Hamburg. Zielgruppe: alle Nutzer, nicht eine Branche.

## Was es gibt

- `public/index.html` (nur noch das HTML-Gerüst), `public/app/app.js` (das Skript der Karte und der Ortsauskunft, als Modul geladen), `public/app/hilfen.js` (Helfer, Farbreihen) und `public/app/karte.css`; MapLibre GL 4.7.1, d3, topojson. Aufgeteilt am 10. Dezember 2026; wo dieses Dokument Funktionen, Register oder Stile „in `index.html`“ nennt, stehen sie seither in `app/app.js` oder `app/karte.css`. Nach Änderungen `node --check public/app/app.js`. Weitere Teile aus `app.js` in eigene Module zu ziehen ist offen (alles hängt noch in einer Funktion mit gemeinsamem Zustand). Die Kreisgrenzen
  liegen in `public/data/karte.topo.json`, die Kreisdaten lädt die Seite aus `public/data/`. Themen-Reiter Jetzt, Wohnen, Verkehr, Kriminalität. Live-Ebenen des Reiters „Jetzt“ stehen im Register `LIVE` in `index.html`
  (je Ebene: Abruf, Wert je Kreis, Farbe, Legende, Seitenbereich); eine neue Live-Ebene ist ein weiterer Eintrag dort. Live-Daten erneuern sich alle sechs Minuten. Deutschland als Kreissäulen, beim Hineinzoomen Straßenkarte (OpenFreeMap, Stil dark),
  Gebäude in 3D, Infrastruktur (Open Infrastructure Map, Knopf ⚡: Strom-, Gas-, Öl-, Wasser-, Fernwärme- und Datenleitungen, Kraftwerke, Solar- und Windanlagen; Antippen über `infKlick()`), Adresssuche (Photon), Sonnenregler, Live-Abschnitt.
- `public/tiles/hh/`: Hamburger LoD2-Gebäude als Vektorkacheln (z13/z14, Ebene `b`, Felder `h` mittlere
  Dachhöhe und `r` Firsthöhe). `public/hh/netz.json`: Gleise, Tunnel-Ebenen, Stationen.
- `public/data/`: `ebenen.json` (23 Ebenen mit Metadaten), `kreise.json` (Werte je Kreis), `kreise_geo.json`.
- `public/data/gitter/`: Zensus-2022-Gitter 1 km (Einwohner, Miete, Leerstand, Eigentümerquote, Alter), erzeugt mit
  `python3 tools/gitter/build.py` direkt aus den Dateien von destatis.de (lauffähig, lädt selbst). Karte: Rasterbild ab Zoom 9,2
  für Miete, Leerstand, Alter; Klick zeigt die Zelle. Rechenkern in `lib/gitter.js`.
- `public/data/gitter100/`: dieselben fünf Felder im 100-m-Gitter (seit 10. Dezember 2026; `python3 tools/gitter/build100.py [Ordner mit den ZIPs]`, 3,1 Millionen Zellen in 3.821 dünn besetzten Blöcken von 10 km, 44 MB). `zelle100()` in `lib/gitter.js`; Block `zelle_100m` in `v1/gitter`, `nachbarschaft_100m` in `v1/ort`. Die Seite zeigt daraus nur Einwohner, Miete und Leerstand, mit dem Hinweis, dass die Zahl die Zelle beschreibt und nicht ein Haus; keine Kartenebene.
- Bedienung seit 9. Dezember 2026 („einfach wie eine Suchmaschine“, Wunsch des Nutzers): Startansicht `#hero` mit großer Suche, Standort-Knopf und Beispielorten; Antwort oben als Kurzliste `.sum` in `loadOrt()`, alles Weitere in aufklappbaren `details.fold`; Kartenschalter im Menü `#ebm` (Knopf ☰). Neue Funktionen zuerst aus Nutzersicht prüfen: Was will jemand an seiner Adresse wissen, und steht die Antwort ohne Scrollen da?
- Ausrichtung seit 9. Dezember 2026: Ortsauskunft („Was gilt an dieser Adresse?“). Adresssuche oder Klick in der Stadtansicht öffnet `ortPanel()` in `index.html`,
  gespeist aus `v1/ort`; Link `#o-lat,lon`. Keine Gesamtnote je Adresse, keine Aussage über Bewohner. Eigene Domain ist angekündigt; Impressum und Datenschutzhinweis sind angelegt; Betreiber ist seit 10. Dezember 2026 die raffleboxx GmbH (Angaben aus deren Impressum, Auftrag des Nutzers).
- `functions/api/`: `v1/ort` (bündelt alles je Koordinate), `v1/punkt` (mit `gitter_1km`), `v1/gitter`, `v1/unfaelle` (Unfallatlas-Punkte im Umkreis), `v1/haltestellen` (Haltestellen im Umkreis mit Linien und Abfahrten je Tag aus `public/data/haltestellen/`, `tools/haltestellen/build.py`, DELFI über gtfs.de, CC BY 4.0, Soll-Fahrplan, keine Echtzeit; Block `haltestellen` in `v1/ort`), `v1/kreis/[ags]`, `live/wetter`, `live/pegel`, `live/warnungen` (DWD-Warnungen je Kreis),
  `live/luft` (UBA-Stationen), `live/hochwasser` (LHP-Pegel), `live/baustellen` (Baustellen aus Hamburg, Baden-Württemberg, Berlin), `live/radar` (DWD-Regenradar, Bild und Verlauf am Punkt), `live/strom` (SMARD).
- Starkregen-Hinweiskarte des BKG als WMS-Überlagerung (Knopf ≋, ab Zoom 12, zwei Szenarien); keine Punktwerte, solange die Antwort des Dienstes nicht verstanden ist.
- Bauprojekte (Knopf 🚧, `drawBau()`): gemeldete Baustellen der drei Länder mit offenen Daten (`live/baustellen`, dl-de/by-2-0), Autobahn-Arbeitsstellen der BASt aus `public/data/arbeitsstellen.json` (`tools/arbeitsstellen/build.py`, CC BY 4.0, Lage auf Anschlussstellen genau; `.github/workflows/daten.yml` erneuert die Datei zweimal täglich auf `main`), Straßen im Bau aus den OpenFreeMap-Kacheln (Klassen `…_construction`, OSM, ODbL), Bahnstrecken im Bau aus `public/data/bahnbau.json` (`tools/bahnbau/build.py`, DB InfraGO, CC BY 4.0, ohne Bauzeiten) und Vorhaben des Bundesverkehrswegeplans 2030 aus `public/data/vorhaben.json` (`tools/vorhaben/build.py`, BMV/PRINS, CC BY 4.0, Planungsstand 2016, ohne Baufortschritt). Weitere Quellen und ihr Prüfstand in `docs/recherche/bauprojekte.md` (ohne Lizenz: verkehr.autobahn.de, DB BauInfoPortal).
- Erste Zielgruppe seit 9. Dezember 2026 (Wunsch des Nutzers): Bauunternehmen. Block „Für Bauunternehmen“ in der Ortsauskunft (`loadBau()`): `live/bauwetter` (7 Tage, Arbeitszeit 6 bis 18 Uhr, feste Schwellen) und `v1/vergabe` (offene Bauausschreibungen und Zuschläge im Umkreis aus `public/data/vergabe.json`, `tools/vergabe/build.py`, Bekanntmachungsservice des Bundes, CC0; Lage auf Postleitzahl oder Kreis genau, Unterschwelle unvollständig). Neue Funktionen daran messen: Bringt es einem Bauunternehmer einen Auftrag oder erspart es ihm einen verlorenen Bautag?
- `public/bau.html` (seit 9. Dezember 2026): eigene Startseite für Bauunternehmen, „Aufträge und Vorhaben im Umkreis“: Ausschreibungen, Vorinformationen und geplante Energieanlagen in einer Liste (Sortierung Frist, Entfernung, neu), Bauwetter, Abos; Ort, Umkreis und Gewerk nur im lokalen Speicher des Browsers. Die Ortsauskunft in `index.html` hat die Reiter „Vor Ort“ und „Für den Bau“ (`ortTab()`, `data-op`).
- Seiten neben der Karte: `quellen.html`, `ueber.html`, `impressum.html`, `datenschutz.html` (gemeinsames `seite.css`). Name, Anschrift und Kontakt des Betreibers stehen in `public/data/betreiber.json`; leere Felder zeigen die Seiten als fehlend an. Schriften und Bibliotheken liegen in `public/vendor/` (keine Abrufe bei Google, unpkg, cdnjs). `v1/vergabe` kennt `gewerk=` (Gruppen in `lib/vergabe.js`), Vorinformationen und eine Marktübersicht; Abos ohne Speicherung: `v1/feed/vergabe` (Atom) und `live/bauwetter-kalender` (iCalendar). E-Mail-Benachrichtigung fehlt, bis es eine eigene Domain und einen Versanddienst gibt. `v1/standort` (Standort-Check, `loadSt()`): Untergrund, Boden, Grundwasserleiter aus den Übersichtskarten der BGR und Hochwassergefahrenflächen der BfG per WMS GetFeatureInfo (GeoNutzV, Maßstab 1:200.000 bis 1:250.000, kein Baugrundgutachten), dazu Baugenehmigungen je Kreis aus `public/data/baugenehmigungen.json` (`tools/baugenehmigungen/build.py`, Regionalstatistik, dl-de/by-2-0). Schnee-, Wind- und Erdbebenzonen fehlen mangels freier Lizenz. `v1/energie` (`lib/energie.js`, `loadEn()`, Kartenebene `drawEn()` unter Knopf ⚡ mit Legende `#infleg` im Menü): Energieanlagen ab 100 kW in Betrieb und in Planung aus `public/data/energie/` (`tools/energieanlagen/build.py`, Marktstammdatenregister, dl-de/by-2-0); Hausdach-Anlagen bis 30 kW haben im Register keinen Standort unterhalb der Gemeinde, daher nur Zahl je Kreis; keine Betreibernamen.
- API first (seit 9. Dezember 2026, Wunsch des Nutzers): `lib/openapi.js` ist das eine Verzeichnis aller Schnittstellen; daraus entstehen `/api` (Übersicht), `/api/openapi.json` (OpenAPI 3.1) und die Seite `public/doku.html` (Reiter „API“; nicht `api.html`, weil die Adresse `/api` der Schnittstelle gehört). Jede neue Function dort eintragen, der Test vergleicht Verzeichnis, Dateien und Felder. `v1/bau` bündelt Vergabe, Energie und Bauwetter; `v1/quellen` liefert `public/data/quellen.json`, erzeugt mit `python3 tools/quellen/build.py` aus `quellen.html` (nach jeder Änderung dort neu laufen lassen). `docs/recherche/zielgruppen.md`: wer die Seite sonst nutzen würde, Wettbewerber mit Preisen, was fehlt (wichtigste offene Frage: Abdeckung der Unterschwellen-Vergaben; größtes Hindernis: leere Betreiberangaben).
- Ausbau der API am 9. Dezember 2026 (Auftrag: alle Lücken aus `zielgruppen.md` selbstständig schließen): `v1/bauprojekte` (Arbeitsstellen, Bahnbau, Vorhaben im Umkreis), `/api/status` (Alter der Datendateien, Liste `DATENSAETZE` in `functions/api/status.js`), `format=csv|geojson` über `ausgabe()` in `lib/core.js`, Änderungsprotokoll `AENDERUNGEN` in `lib/openapi.js` (bei jeder Änderung der Schnittstelle fortschreiben). Vergabe: Planungsleistungen (CPV 71, `art: planung`, nur mit `gewerk=planung`), `schwelle` aus der Rechtsgrundlage im eForms-XML, Block `abdeckung`; Stand der Abdeckung: von rund 5.500 offenen Einträgen sind etwa 3.000 EU-weit und 2.500 national; nationale Bekanntmachungen kommen im Kurzformat (ohne `mainProcurementCategory`, CPV zweistellig, wechselnde Namensraum-Kürzel) und werden über die Postleitzahl verortet (GeoNames, CC BY 4.0). Wie vollständig die nationalen sind, ist nicht bezifferbar. `public/bericht.html?lat&lon&ort`: druckbarer Standortbericht (Verweis in der Ortsauskunft). `/?einbetten#o-lat,lon`: Karte ohne Kopfzeile für iframes.
- Seit 9. Dezember 2026: `v1/bodenrichtwert` (`lib/bodenrichtwert.js`, je Land ein Adapter in `LAENDER`, acht Länder mit offenem Dienst; die übrigen acht stehen mit Begründung in `OHNE`, Hamburg eingeschlossen, weil der WFS meist leer antwortet; Hessen erscheint zweijährlich unter einem Pfad mit Jahreszahl, zurzeit `/2024/`) und `v1/laerm` (`lib/laerm.js`, Schienenlärm des Eisenbahn-Bundesamts per WFS, dl-de/by-2-0). Beide fragen bei jeder Anfrage die fremden Dienste ab (Cache ein Tag) und stehen deshalb nicht in `v1/ort`; Anzeige über `loadLB()` in der Ortsauskunft (Reiter „Vor Ort“: Falte `#lbb` und Kurzzeilen `#rbr`, `#rla`) und in `bericht.html`. Straßenlärm fehlt, weil der Dienst des Umweltbundesamts keine Lizenz nennt (`docs/recherche/quellen-2.md`).
- `v1/breitband` (`lib/breitband.js`, seit 9. Dezember 2026): Breitbandatlas der Bundesnetzagentur im 100-m-Gitter (EPSG:25832, dl-de/by-2-0), sechs Werte je Zelle in `public/data/breitband/b/` (20-km-Blöcke, dünn besetzt: Zellnummern uint16, dann je Zelle sechs Bytes, 255 = keine Angabe). `tools/breitband/build.py [Datei.gpkg] --stand JJJJMMTT` lädt 310 MB und läuft 15 Sekunden; die Quelle erscheint halbjährlich mit dem Stand im Dateinamen, deshalb von Hand erneuern (nicht im Workflow). `/api/status` meldet die Datei nach 200 Tagen als überfällig. Mobilfunk als Block `mobilfunk` derselben Schnittstelle: Mobilfunk-Monitoring der Bundesnetzagentur, Zahl der Netzbetreiber je Technik in jeder der 35,8 Millionen Zellen, `public/data/mobilfunk/b/` lauflängenkodiert, `tools/mobilfunk/build.py [Datei.csv] --stand JJJJMM` (lädt 105 MB, vierteljährlich, von Hand). Die Blöcke `breitband` und `mobilfunk` stehen auch in `v1/ort`.
- Gemeindeebene seit 10. Dezember 2026: `v1/gemeinde` (Punkt oder `ags=`) und `v1/gemeinden?kreis=` (auch CSV), `lib/gemeinde.js`, Block `gemeinde` in `v1/ort`. `tools/gemeinden/build.py [DE_VG250.gpkg]` führt fünf Gemeindetabellen der Regionalstatistik (Einwohner, Fläche, Wohnungsbestand, Beschäftigte am Arbeitsort, Hebesätze) mit den VG250-Grenzen des BKG zusammen, je Kreis eine Datei in `public/data/gemeinden/` (Grenzen in UTM32, auf 30 m vereinfacht, 19 MB). Die Regionalstatistik antwortet zeitweise mit 503; das Skript wiederholt. Echte Zeitreihen je Gemeinde gibt der Tabellenabruf ohne Anmeldung nur für Fläche und Flächennutzung her, deshalb zeigt die Seite je Kennzahl nur den jüngsten Stand.
- Seit 10. Dezember 2026 (Wunsch des Nutzers): `public/wuensche.html` mit `v1/wuensche` (`lib/wuensche.js`; GET liest freigegebene Einträge, POST sendet ein; Ablage in Workers KV, Bindung `WUENSCHE`, Verwaltung über `wuensche-verwaltung.html` mit dem Geheimnis `ADMIN_TOKEN`; ohne Bindung meldet die Schnittstelle `eingerichtet: false` und die Seite zeigt Mail und GitHub als Ersatz; die Sitzung darf bei Cloudflare nichts anlegen, das richtet der Nutzer ein). `public/blog.html` und `blog-*.html`: KI-Blog, von der KI geschrieben und so gekennzeichnet; nur belegte Vorgänge aus dem Projekt, Zahlen vor dem Schreiben im Repo nachschlagen. `ueber.html` trägt den persönlichen Text über Christoph Gerlach (raffleboxx, DoFirst) selbst; nur Angaben von seinen eigenen öffentlichen Seiten, Ton mit Humor. E-Mail-Benachrichtigung bleibt zurückgestellt, bis es eine Domain gibt (Speichern von Adressen ist erlaubt, wenn Nutzer es wollen).
- Handy-Bedienung (10. Dezember 2026, Wunsch des Nutzers): Das Menü `#ebm` ist auf schmalen Bildschirmen ein Blatt am unteren Rand mit 46 px hohen Schaltern. Jede Punktart der Karte ist einzeln schaltbar: Register `SCH` in `index.html` (Kennung, Name, Zeichen, Kartenebenen); ein neuer Punkt-Layer wird dort eingetragen. Die Schalter wirken über ein Tor um `map.addLayer` und `map.setLayoutProperty` (`AUSL`, gewünschte Sichtbarkeit in `WUNSCH`), die Wahl steht im lokalen Speicher unter `ebAus`. Die Legende klappt per Antippen ein (auf dem Handy anfangs zu). `window.karte()` gibt die Karte für Prüfungen heraus. Neue Oberflächen immer auch mit dem Gerät „iPhone 13“ in Playwright prüfen (Tippziele mindestens 44 px, keine Überbreite).
- `docs/recherche/bedarf.md`: Bedarf von Privatleuten und Firmen, Ranglisten, rechtliche Grenzen (kein Adress-Score über Personen, § 37a BDSG).
- `docs/recherche/`: Katalog weiterer Datenquellen mit Prüfstand und Rangliste, Vergleich mit bestehenden Angeboten. Helfer in `lib/core.js`.
- `test/functions.test.mjs`: `npm test`, läuft ohne Cloudflare.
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

## Bekannte Mängel in den Daten

- Die 23 Ebenen gelten je Kreis (400 Einheiten). Feiner sind nur die fünf Zensus-Felder im 1-km- und im 100-m-Gitter.
- Kriminalität kommt seit 10. Dezember 2026 direkt vom BKA (`tools/kriminalitaet/build.py`, Kreistabelle T01 der PKS 2025 und 2019 als Excel; bka.de bricht Downloads ab, das Skript setzt fort). Die frühere Aufbereitung Dritter stimmte für 2025 in allen 400 Kreisen und 15 Delikten mit dem Original überein, für 2019 in 397.
- Die Kreissummen der Unfälle zählt `tools/unfaelle/build.py` seit 10. Dezember 2026 selbst aus den Unfallorten 2024 (identisch mit den früheren Werten).
- Wohnen je Kreis (Miete, Leerstand, Heizenergie) kommt seit 10. Dezember 2026 aus der amtlichen Regionaltabelle des Zensus (`tools/zensus_kreise/build.py`, Blatt „CSV-Wohnungen“, 21 MB von destatis.de; die Spalte für Fernwärme heißt dort versehentlich `NERGIETRAEGER__8`). Nur das Durchschnittsalter je Kreis ist noch aus dem 1-km-Gitter hochgerechnet.
- Hamburger Gebäude kommen aus einem privaten GitHub-Projekt, nicht direkt von der Stadt. Für die Veröffentlichung aus dem Original neu aufbauen.
- Unfälle: `public/data/unfaelle/` kommt seit 9. Dezember 2026 direkt aus dem Unfallatlas (`tools/unfaelle/build.py`, 2023 bis 2025, je Unfall ein Punkt; `v1/unfaelle`, Block `unfaelle` in `v1/ort`). Die Originaldatei 2024 hat genau 268.519 Zeilen, die Kreissummen stimmen also mit dem Original überein.
- Unfälle 2024: 268.519 in den Daten gegen 290.701 amtlich (Destatis), rund 92 %. Ob die Lücke über die
  Länder gleich verteilt ist, ist offen (Thüringen 260 je 100.000, Schleswig-Holstein 396).
- Kleine Fallzahlen: Raub auf der Straße hat in 236 von 400 Kreisen unter 20 Fälle, Autodiebstahl in 136,
  Taschendiebstahl in 123, Wohnungseinbruch in 43. Diese Kreise sind auf der Häufigkeitskarte grau, ohne Rang
  und in der Schnittstelle mit `kleine_fallzahl` gekennzeichnet (Schwelle `min_faelle` in `ebenen.json`).
- Trend seit 2019: Eisenach ist für 2019 zum Wartburgkreis addiert; Eichsfeld und Unstrut-Hainich-Kreis haben Gemeinden getauscht, dort gilt der 2019er Wert für das alte Gebiet (Liste
  `geschaetzt_2019` in `ebenen.json`, Feldname aus Verträglichkeit beibehalten). Das BKA rechnet 2019 mit Einwohnern nach Zensus 2011, 2025 nach Zensus 2022. Gekennzeichnet: Stern am Trend, gestrichelter Rand auf der Trendkarte,
  `vergleich_2019_geschaetzt` in der Schnittstelle.
- Zensus-Kreiswerte: Die frühere Hochrechnung aus dem Gitter wich beim Leerstand im Median um 0,23 Prozentpunkte ab (bis 2 Punkte, bundesweit 4,5 statt 4,33 %); seit der Umstellung stehen die amtlichen Werte da.
- Hamburg: Gebäude nur als Block auf mittlerer Dachhöhe, Tunneltiefen geschätzt (7 m je Ebene).

## Reihenfolge, die sich anbietet

1. Deployen und die Liste "Nie geprüft" abarbeiten.
2. (Erledigt: Vollständigkeitshinweis an den Unfall-Ebenen, kleine Fallzahlen, geschätzte Kreise.)
3. (Erledigt, 1 km und 100 m; als Dateiblöcke statt Vektorkacheln.) Zensus als 100-m- oder 1-km-Gitter für echte Nachbarschaftswerte (Quelle: zensus2022.de, Gitterdaten;
   oder das Projekt JsLth/z22data). Als Vektorkacheln (PMTiles auf R2) statt als JSON.
4. Daten aus Originalquellen: BKA (PKS-Kreistabellen), unfallatlas.statistikportal.de (Punktdaten mit
   Koordinaten, also adressgenau nutzbar), Transparenzportal Hamburg (LoD2, Baumkataster, hvv GTFS).
5. Fehlende Themen: Bodenrichtwerte und Preise, Einkommen, Schulen und Ärzte, Lärm, Hochwasser, Luft,
   Breitband. Für Hamburg: Wasser und Bäume als 3D, Bahnen nach Fahrplan.
6. Echte Schatten und Dachformen brauchen eine eigene 3D-Ebene (three.js als MapLibre-Custom-Layer);
   ein funktionierender Ansatz mit Sonnenstand und Schattenwurf liegt in `tools/pipeline/hamburg_ausschnitt.py`
   (Datenaufbereitung) und wurde als eigenständige three.js-Seite gebaut.

## Regeln für dieses Projekt

- Jede Zahl braucht Quelle, Stand und Lizenz in der Antwort der Schnittstelle. Auf der Seite steht an der Zahl nur ein Kürzel und ein Verweis; Herausgeber, Lizenz, Stand und Grenzen jeder Quelle stehen gesammelt in `public/quellen.html` (Wunsch des Nutzers, 9. Dezember 2026). Jede neue Quelle dort eintragen.
- Nichts erfinden: Fehlt eine Quelle, bleibt die Ebene leer und sagt das.
- hvv-Echtzeitdaten (Geofox) nicht öffentlich zeigen, solange die Bedingungen nicht selbst geprüft sind.
  Hinweis darauf stammt aus der README des Projekts HamburgUnderground3D.
- Adressen werden nicht gespeichert.
- Texte auf der Seite auf Deutsch, sachlich, ohne Rang-Aussagen, die die Daten nicht tragen.
