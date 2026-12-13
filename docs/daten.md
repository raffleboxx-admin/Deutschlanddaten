# Kreisdaten, Zensus-Gitter und bekannte Mängel

Ausgelagert aus `CLAUDE.md` am 13. Dezember 2026, Text unverändert. Nach jeder Änderung in diesem Bereich hier fortschreiben.

- `public/data/`: `ebenen.json` (26 Ebenen mit Metadaten), `kreise.json` (Werte je Kreis), `kreise_geo.json`.
- `public/data/gitter/`: Zensus-2022-Gitter 1 km (Einwohner, Miete, Leerstand, Eigentümerquote, Alter), erzeugt mit
  `python3 tools/gitter/build.py` direkt aus den Dateien von destatis.de (lauffähig, lädt selbst). Karte: Rasterbild ab Zoom 9,2
  für Miete, Leerstand, Alter; Klick zeigt die Zelle. Rechenkern in `lib/gitter.js`.
- `public/data/gitter100/`: dieselben fünf Felder im 100-m-Gitter (seit 10. Dezember 2026; `python3 tools/gitter/build100.py [Ordner mit den ZIPs]`, 3,1 Millionen Zellen in 3.821 dünn besetzten Blöcken von 10 km, 44 MB). `zelle100()` in `lib/gitter.js`; Block `zelle_100m` in `v1/gitter`, `nachbarschaft_100m` in `v1/ort`. Die Seite zeigt daraus nur Einwohner, Miete und Leerstand, mit dem Hinweis, dass die Zahl die Zelle beschreibt und nicht ein Haus; keine Kartenebene.
- Kartenebenen der Gruppe Wirtschaft (seit 13. Dezember 2026, Wunsch des Nutzers): `insolvenzen` (beantragte Unternehmensinsolvenzen je 1.000 Niederlassungen, `v = [Wert, Anträge, null]`) und `arbeitslos` (Arbeitslosenquote); schreibt `tools/wirtschaft/build.py` am Ende über `kartenebenen()` (allein: `--nur-karte`), also wöchentlich im Workflow. Sachsen-Anhalt meldet keine Kreiswerte der Insolvenzen. Einzelne Insolvenzbekanntmachungen werden bewusst nicht übernommen (nicht zur Weiterverwendung freigegeben, Personennamen bei Selbständigen).

## Bekannte Mängel in den Daten


- Die 26 Ebenen gelten je Kreis (400 Einheiten). Feiner sind nur die fünf Zensus-Felder im 1-km- und im 100-m-Gitter.
- Kriminalität kommt seit 10. Dezember 2026 direkt vom BKA (`tools/kriminalitaet/build.py`, Kreistabelle T01 der PKS 2025 und 2019 als Excel; bka.de bricht Downloads ab, das Skript setzt fort). Die frühere Aufbereitung Dritter stimmte für 2025 in allen 400 Kreisen und 15 Delikten mit dem Original überein, für 2019 in 397.
- Einkommen je Kreis (seit 10. Dezember 2026): verfügbares Einkommen je Einwohner 2024 aus den Volkswirtschaftlichen Gesamtrechnungen der Länder (`tools/einkommen/build.py`, Arbeitsmappe vom Statistikportal, Adresse mit Monat und Berechnungsstand im Pfad, jährlich von Hand erneuern; Verbreitung mit Quellenangabe gestattet). Ebene `einkommen` in der Gruppe Wohnen, Feld `kuerzel` an der Ebene steuert das Quellenkürzel auf der Seite. Die Tabelle der Regionalstatistik (82411-01-03-4) endet 2021 und wird deshalb nicht genutzt.
- Wohnen je Kreis (Miete, Leerstand, Heizenergie) kommt seit 10. Dezember 2026 aus der amtlichen Regionaltabelle des Zensus (`tools/zensus_kreise/build.py`, Blatt „CSV-Wohnungen“, 21 MB von destatis.de; die Spalte für Fernwärme heißt dort versehentlich `NERGIETRAEGER__8`). Das Durchschnittsalter je Kreis kommt seit 10. Dezember 2026 aus der Regionalstatistik (`tools/alter/build.py`, Tabelle 12411-07-01-4, Fortschreibung zum 31.12.2025, jährlich von Hand erneuern); die Ebene trägt deshalb das Kürzel „Regionalstatistik“ und ein anderes Jahr als die Zensus-Ebenen.
- Unfälle: `public/data/unfaelle/` kommt seit 9. Dezember 2026 direkt aus dem Unfallatlas (`tools/unfaelle/build.py`, 2023 bis 2025, je Unfall ein Punkt; `v1/unfaelle`, Block `unfaelle` in `v1/ort`). Die Originaldatei 2025 hat 273.007 Zeilen.
- Unfälle je Kreis seit 13. Dezember 2026 amtlich: `tools/unfaelle/kreise.py` setzt `unfall` aus der Regionalstatistik (Tabelle 46241-01-04-4, Unfälle mit Personenschaden 2025, 297.364, Kreissumme gleich Bundeszahl) und zählt `unfall_schwer` aus den Unfallorten 2025 des Atlas (die Tabelle weist Schwerverletzte nicht aus). Die Lücke des Atlas ist nicht gleich verteilt: 2025 enthält er 91,8 % der Unfälle, je Land 76,0 % (Niedersachsen) bis 95,7 % (Sachsen), je Kreis 49 % (Emden) und 50 % (Braunschweig) bis 98 %; die bisherige Kreisebene zeigte Niedersachsen damit rund ein Viertel zu niedrig. Anteile je Land und Kreis in `public/data/unfaelle/abdeckung.json`, am Punkt im Feld `vollstaendigkeit` von `v1/unfaelle`. `tools/unfaelle/build.py` schreibt keine Kreiswerte mehr und lässt `abdeckung.json` stehen; nach einem neuen Atlasjahr beide Skripte laufen lassen, danach `tools/analyse/regionen.py` und `lebensqualitaet.py`.
- Kleine Fallzahlen: Raub auf der Straße hat in 236 von 400 Kreisen unter 20 Fälle, Autodiebstahl in 136,
  Taschendiebstahl in 123, Wohnungseinbruch in 43. Diese Kreise sind auf der Häufigkeitskarte grau, ohne Rang
  und in der Schnittstelle mit `kleine_fallzahl` gekennzeichnet (Schwelle `min_faelle` in `ebenen.json`).
- Trend seit 2019: Eisenach ist für 2019 zum Wartburgkreis addiert; Eichsfeld und Unstrut-Hainich-Kreis haben Gemeinden getauscht, dort gilt der 2019er Wert für das alte Gebiet (Liste
  `geschaetzt_2019` in `ebenen.json`, Feldname aus Verträglichkeit beibehalten). Das BKA rechnet 2019 mit Einwohnern nach Zensus 2011, 2025 nach Zensus 2022. Gekennzeichnet: Stern am Trend, gestrichelter Rand auf der Trendkarte,
  `vergleich_2019_geschaetzt` in der Schnittstelle.
- Zensus-Kreiswerte: Die frühere Hochrechnung aus dem Gitter wich beim Leerstand im Median um 0,23 Prozentpunkte ab (bis 2 Punkte, bundesweit 4,5 statt 4,33 %); seit der Umstellung stehen die amtlichen Werte da.
- Hamburg: Tunneltiefen geschätzt (7 m je Ebene). Dächer ohne Gauben und Schattenwurf; Dachformen automatisch abgeleitet (Höhen laut Stadt auf etwa 1 m genau).
