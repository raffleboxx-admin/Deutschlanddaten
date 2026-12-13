# Denkmalschutz am Punkt: Prüfstand der Landesdienste (10. Dezember 2026)

Gesucht: je Land ein offener Kartendienst der Denkmalbehörde, der am Punkt abfragbar ist und eine klare offene Lizenz nennt.

| Land | Dienst | Lizenz | Ergebnis |
|---|---|---|---|
| Hamburg | WMS `geodienste.hamburg.de/HH_WMS_Denkmalschutz` (Baudenkmal, Ensemble, Gartendenkmal, Welterbe) | dl-de/by-2-0 | eingebunden; Rathaus und Speicherstadt geprüft. Bodendenkmäler liegen in einem zweiten Dienst (`HH_WMS_Denkmal_public`), noch nicht eingebunden |
| Berlin | WMS `gdi.berlin.de/services/wms/denkmale` | dl-de/zero-2-0 | eingebunden; nur WMS 1.3.0 liefert JSON, bei mehreren Ebenen mehrere Dokumente hintereinander; Brandenburger Tor geprüft |
| Hessen | WMS `geodienste.denkx.de/geoserver/denkx/wms` | dl-de/by-2-0 (laut Metadatensatz im GDI-DE-Katalog, Quellenvermerk LfDH) | eingebunden; Römerberg geprüft |
| Niedersachsen | WMS des Denkmalatlas | Datensatz CC BY 4.0, Dienst nennt „restricted“ | nicht eingebunden, Widerspruch ungeklärt |
| Brandenburg | `gis-bldam-brandenburg.de/ows/` | dl-de/by-2-0 | Bodendenkmale vollständig, Baudenkmale nur für die Gebiete der gedruckten Denkmaltopographien; seit 11. Dezember 2026 eingebunden, aber nur Bodendenkmale und Grabungsschutzgebiete (`ows/bodendenkmale`, GML; der WMS nennt Nummer, Kreiskürzel und ein Datum ohne Erläuterung) |
| Saarland | ArcGIS-WMS des Geoportals | CC BY 4.0 | antwortet, in der Prüfung kein Treffer; nicht eingebunden |
| Bayern | `geoservices.bayern.de/od/wms/gdi/v1/denkmal` | CC BY-ND 4.0 | Lizenz nicht auf der Liste |
| Schleswig-Holstein | Denkmalliste als JSON/CSV | CC BY 4.0 | ohne Koordinaten |
| Bremen, Sachsen-Anhalt | WMS/WFS | „CC-BY“ ohne Version | nein |
| NRW, Rheinland-Pfalz, Baden-Württemberg, Mecklenburg-Vorpommern, Sachsen, Thüringen | – | – | kein offener Landesdienst gefunden (nicht abschließend) |

Die Punktabfrage arbeitet mit einem Fenster von rund 60 m und der Toleranz des Dienstes; ein Treffer kann das Nachbargebäude sein.

## Nachtrag 10. Dezember 2026: Bodendenkmalpflege Hamburg

Der zweite Hamburger Dienst `geodienste.hamburg.de/HH_WMS_Denkmal_public` (Archäologisches Museum Hamburg, dl-de/by-2-0 laut Dienst und Transparenzportal) ist eingebunden: Bodendenkmäler, Grabungsschutzgebiete, Hügelgräbergruppen, historische Orts- und Stadtkerne, archäologische Vorbehalts- und Erwartungsflächen. Nicht abgefragt: Untersuchungsflächen, archäologisch bedeutsame Landschaften, weitere Fundplätze. Erwartungs- und Vorbehaltsflächen setzen `in_denkmal` nicht auf wahr. Geprüft am Rathausmarkt (Stadtkern Altstadt, Nr. 3329).

## Nachtrag 10. Dezember 2026: Nordrhein-Westfalen

WFS `www.wfs.nrw.de/wfs/denkmal` (Ebenen `denkmal_flaechen` 33.872, `denkmal_punkte` 68.848, `denkmal_linien` 832; nur GML). Lizenz dl-de/zero-2-0 laut Metadatensatz „Listen der Denkmäler nach dem Denkmalschutzgesetz NRW“ im Katalog des Landes (CSW `apps.geoportal.nrw.de/csw/service`), dort auch der Vermerk „Datenbestand im Aufbau“. Abdeckung geprüft mit je 600 m um das Zentrum: Soest 430, Aachen 460, Bonn 342 Einträge; Köln, Düsseldorf, Dortmund, Münster, Paderborn null. Deshalb zwei Schritte in `nrw()`: Punkt (Flächen ± 3 m, Adresspunkte ± 20 m), ohne Treffer die Zahl im Umkreis von 1 km; null ergibt `erfasst: false`. Große Bauten mit entferntem Adresspunkt (Aachener Dom, Bonner Münster) werden am Punkt nicht gefunden; die Umkreiszahl steht dann dabei. Der WMS desselben Dienstes lieferte bei GetFeatureInfo durchweg leere Antworten und wird nicht genutzt.

Niedersachsen: Der Dienst des Denkmalatlas verweist auf CC BY-SA 4.0; das steht nicht auf der Liste der hier genutzten Lizenzen und bleibt draußen.

## Nachtrag 13. Dezember 2026: weitere Länder eingebunden

Auf Wunsch des Nutzers („bau alles ein, was du als Problem klassifiziert hast“) erneut geprüft und eingebunden:

| Land | Dienst | Lizenz | Ergebnis |
|---|---|---|---|
| Baden-Württemberg | WFS `owsproxy.lgl-bw.de/owsproxy/wfs/WFS_LAD_Kulturdenkmale_Bau_Kunstdenkmalpflege` und `…/WFS_LAD_Archaeologische_Kulturdenkmale_BW`, je zwei Typen | dl-de/by-2-0 laut AccessConstraints (GovData führt „other-closed“; der Dienst ist genauer) | eingebunden; BBOX vergleicht nur Rechtecke, deshalb `CQL_FILTER=DWITHIN(geom,POINT(x y),3,meters)` in EPSG:25832; Heiliggeistkirche Heidelberg geprüft |
| Saarland | ArcGIS-WFS `Internet/Denkmalschutz` | CC BY 4.0 (früherer Prüfstand; GetCapabilities: „keine Bedingungen“) | eingebunden; BBOX wirkt nur in EPSG:4326 (Breite, Länge), in EPSG:25832 immer leer, daher der frühere Befund „kein Treffer“; Ludwigskirche geprüft |
| Bremen | WFS `geodienste.bremen.de/wfs_kulturdenkmale` (nur GML) | „CC-BY“ ohne Version | eingebunden, Lizenz so benannt; Feld `d_4100` (Personen) wird nicht übernommen |
| Niedersachsen | OGC API `geodatendienste.denkmalatlas.niedersachsen.de/xtraserver-webapi/denkmale/v1`, Sammlung `protectedsite` | CC BY-SA 4.0 laut API | eingebunden mit Hinweis auf die Weitergabe unter gleicher Lizenz; antwortet etwa jedes zweite Mal mit 404, unbekannte Zusätze in der Adresse mit 400 oder 404, deshalb bis zu vier Versuche mit wechselndem `limit` |
| Sachsen-Anhalt | ArcGIS-REST `LDA/denkmale_public` (nicht `denkmale_udb`) | CC BY-NC-ND 3.0 DE laut Nutzungsbedingungen des LDA | eingebunden als Klasse „nur nicht kommerziell“, Angaben unverändert |
| Rostock (Stadt) | WFS `geo.sv.rostock.de/geodienste/baudenkmale_denkmalbereiche/wfs` | CC0 1.0 | eingebunden (`STAEDTE`); je Abfrage nur ein Typ, Koordinaten als [Breite, Länge], Punkt in Fläche selbst geprüft |
| Sachsen | `cardomap3.idu.de/lfds/public/ogc.ashx?PKGID=5` | keine Angabe („Fees: none“, Metadaten „Bedingungen unbekannt“) | technisch nutzbar, ohne belegte Lizenz nicht eingebunden |
| Schleswig-Holstein | „Geodaten Denkmalliste SH“ (GeoJSON, 17.852 Flächen, EPSG:25832, 37 MB) | CC BY 4.0 | eingebunden (1.79.0) als Datei: `tools/denkmal_sh/build.py <geojson>` schreibt Blöcke von 0,05 Grad nach `public/data/denkmal/sh/b/` (gebündelt, 8 MB); Lübeck fehlt in der Landesliste (eigene Denkmalbehörde) und meldet abgedeckt: false |
