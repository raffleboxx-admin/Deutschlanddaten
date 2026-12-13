# 3D-Darstellung: Bibliotheken und Ausbaupfade (Recherche 13. Dezember 2026)

Auftrag des Nutzers: Open-Source-Bausteine für eine schönere, granularere, interaktivere 3D-Karte finden; **noch nichts einbauen**. Versionen und Lizenzen aus npm, PyPI und den LICENSE-Dateien; (u) = ungeprüft.

## Wichtigster Fund

Hamburg stellt das LoD2-Modell bereits als **3D Tiles** bereit: `https://www.daten-hamburg.de/gdi3d/datasource-data/LoD2/tileset.json` (3D Tiles 1.0, b3dm ohne Texturen, ALKIS-ID je Gebäude, CORS offen). Lizenz des Dienstes nicht gefunden (u); die LoD2-Daten selbst stehen unter dl-de/by-2-0. Damit lässt sich ein Renderer ohne eigene Aufbereitung testen – vorher Lizenz beim LGV klären.

## Kandidaten

| Kandidat | Lizenz | Stand | Verhältnis zu MapLibre | Nutzen / Risiko |
|---|---|---|---|---|
| MapLibre GL JS 6.x | BSD-3 | 6.22.0 (10.12.2026) | gleiche Bibliothek, Sprung von 4.7.1 | Globus, Terrain, Atmosphäre/Nebel, Hillshade-Verfahren, `color-relief`, datengesteuerte Extrusions-Deckkraft, Drehen um Mauszeiger. 6.0 verlangt WebGL2 und nur ESM. |
| Mapterhorn (Gelände) | Code BSD-3, Daten mit Quellenangabe | Terrarium-Kacheln, WebP 512 px | `raster-dem` nativ | Hochaufgelöstes Gelände für Deutschland (Auflösung u). |
| deck.gl + @deck.gl/maplibre | MIT | 9.4.2; v10 Alpha (WebGPU) | Overlay, `interleaved: true` | TripsLayer (Züge auf der GPU), Tile3DLayer, TerrainLayer, Picking. Mehr Bundle. |
| loaders.gl | MIT | 4.5.5 | über deck.gl | 3D Tiles, I3S, LAS/COPC. |
| 3d-tiles-renderer (NASA-AMMOS) | Apache-2.0 | 0.5.4 | three.js-Custom-Layer, offizielles MapLibre-Beispiel | 3D Tiles 1.0/1.1; Karte bleibt erhalten. |
| CesiumJS | Apache-2.0 | 1.148.1 | Ersatz (eigener Globus) | Vollständigster 3D-Tiles-Viewer; schwer, Ion-Ebenen abschalten. |
| @dvt3d/maplibre-three-plugin | Apache-2.0 | 1.7.1 | Brücke MapLibre–three.js | Nachfolger für threebox. |
| iTowns (IGN) | MIT/CeCILL-B | 2.47.0 | Ersatz | stark bei amtlichen Daten, Punktwolken. |
| Giro3D | MIT | 3.0.0 | Ersatz | Fachanwendungen, DGM, COPC. |
| Potree / potree-core | BSD-2 / MIT | aktiv | Ersatz / three.js | Laserscan-Punktwolken; viele Dateien, nur R2. |
| pg2b3dm (Geodan) | MIT | 2.25.1 | Tiler | 3DCityDB v5 → 3D Tiles 1.1 mit Attributen (wie 3dbag.nl). |
| 3DCityDB citydb-tool, citygml-tools | Apache-2.0 | aktiv (u) | Import | Vorstufe für pg2b3dm. |
| py3dtiles | Apache-2.0 | 12.1.1 | Tiler | Punktwolken/Netze; CityGML-Eingang (u). |
| PMTiles | BSD-3 | 4.5.0 | Protokoll-Plugin | braucht Range-Anfragen: nicht auf Pages, auf R2 mit Worker. |
| Masterportal (Hamburg) | MIT (u) | 2.49 | OpenLayers + Cesium | Vorbild für einen 3D-Modus, nicht einbauen. |

Ausschließen: ShadeMap (kommerziell, UNLICENSED), threebox und three-geo (verwaist), OSM Buildings (Dienst mit Schlüssel, ODbL), Google Photorealistic 3D Tiles (proprietär).

## Drei Ausbaupfade

1. **Klein, MapLibre-Bordmittel (1–3 Tage):** Upgrade auf 6.22; Gelände über Mapterhorn mit Hillshade und `color-relief` (Zoom 8–13); Himmel und Nebel; Gebäude beim Überfahren hervorheben (`feature-state`, Kennung in Ebene `b` prüfen); Kameraflüge. Risiko: Gelände und Hamburger Blöcke/Dächer auf gleicher Höhe halten (Terrain unter Zoom 14 auf null blenden).
2. **Mittel, deck.gl-Overlay (1–2 Wochen):** zuerst TripsLayer für die Züge aus `fahrplan.json` (flüssiger als der Sekundentakt in `bahn.js`), dann Tile3DLayer mit dem Hamburger tileset.json und Infoabfrage über die ALKIS-ID. Bei 9.4 bleiben, v10 bricht die API.
3. **Groß, eigene 3D Tiles (3–6 Wochen):** 3d-tiles-renderer als three.js-Layer; Aufbereitung CityGML → 3DCityDB v5 → pg2b3dm (3D Tiles 1.1 mit Höhe, Dachform als Attribut), Orthophotos als Textur (u), weitere Länder mit offenem LoD2 (NRW, BY, NI, HE, ST, BB, RP, SL, HB, SN; siehe `luecken-2026-12.md`). Hosting auf R2 (Tausende Kacheln). Sonnenstand/Schatten aus `dach.js` müssten neu entstehen.

## Empfehlung der Recherche

Pfad 1 zuerst (größter sichtbarer Gewinn ohne neue Abhängigkeiten), dann ein Prototyp mit dem Hamburger 3D-Tiles-Dienst über 3d-tiles-renderer, um die Leistung auf dem Handy zu messen, bevor eine eigene Pipeline entsteht. deck.gl gezielt für die Züge; Cesium höchstens als eigene Seite.

Quellen: MapLibre Changelog und Roadmap, deck.gl Dokumentation (MapLibre-Overlay), github.com/NASA-AMMOS/3DTilesRendererJS, github.com/Geodan/pg2b3dm, github.com/mapterhorn/mapterhorn, protomaps.com/blog/mapterhorn-terrain, LGV-Seite 3D-Stadtmodell, EU-OSS-Katalog (Masterportal), github.com/dvt3d/maplibre-three-plugin, npm und PyPI.
