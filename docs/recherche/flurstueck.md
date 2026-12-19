# Flurstücke am Punkt: Prüfstand der Landesdienste (10. Dezember 2026)

Gesucht: je Land ein offener Dienst, der zu einer Koordinate das Flurstück nennt (ohne Eigentümer). Jeder Dienst wurde mit einer echten Abfrage geprüft (`lib/flurstueck.js`, Register `LAENDER`).

| Land | Dienst | Lizenz | Prüfpunkt und Ergebnis |
|---|---|---|---|
| Nordrhein-Westfalen | OGC-API `ogc-api.nrw.de/lika/v1`, Sammlung `flurstueck` | dl-de/zero-2-0 | Köln: Flur 31, Flurstück 1369, 845 m², Straßenverkehr |
| Hamburg | OGC-API `api.hamburg.de/datasets/v1/alkis_vereinfacht` | dl-de/by-2-0 | Rathausmarkt: Altstadt Nord 1396, 18.098 m² |
| Berlin | WFS `gdi.berlin.de/services/wfs/alkis_flurstuecke` | dl-de/zero-2-0 | Mitte, Flur 919, Flurstück 558 (ohne Nutzung) |
| Brandenburg | WFS `isk.geobasis-bb.de/ows/alkis_vereinf_wfs` | dl-de/by-2-0 | Potsdam, Flur 25, Flurstück 1470 |
| Sachsen | WFS `geodienste.sachsen.de/aaa/public_alkis/vereinf/wfs` | kostenfrei mit Quellenangabe | Dresden Altstadt I, 2523/12 |
| Thüringen | WFS `geoproxy.geoportal-th.de/…/adv_alkis_wfs` | CC BY 4.0 | Erfurt-Mitte, Flur 136, 171/2 |
| Hessen | WFS `gds.hessen.de/wfs2/aaa-suite/…/alkis/vereinf/wfs` | ohne Einschränkung (§ 18 HVGG) | Frankfurt Bezirk 1, Flur 10, 13/1 (ohne Nutzung) |
| Sachsen-Anhalt | WFS `geodatenportal.sachsen-anhalt.de/…/ST_LVermGeo_ALKIS_WFS_OpenData` | dl-de/by-2-0 | Magdeburg, Flur 153, 437/5 |
| Niedersachsen | WFS `opendata.lgln.niedersachsen.de/doorman/noauth/alkis_wfs_einfach` | CC BY 4.0 | Hannover, Flur 45, 211/98 |
| Mecklenburg-Vorpommern | WFS `geodaten-mv.de/dienste/alkis_wfs_einfach` | CC BY 4.0 | Schwerin, Flur 74, Flurstück 6 |
| Rheinland-Pfalz | WFS `geoportal.rlp.de/registry/wfs/519` | dl-de/by-2-0 | Mainz, Flur 17, 54/10 |
| Saarland | OGC-API `geoportal.saarland.de/spatial-objects/414` | dl-de/by-2-0 | St. Johann, Flur 2, 71/1 |
| Baden-Württemberg | WFS `owsproxy.lgl-bw.de/owsproxy/wfs/WFS_LGL-BW_ALKIS` | dl-de/by-2-0 | Stuttgart, Flurstück 6 (ohne Nutzung) |
| Bremen | WFS `geodienste.bremen.de/wfs_hduk2958loah3976niun` | CC BY 4.0 | Altstadt 3, Flur 3, 148/32 |
| Schleswig-Holstein | WFS INSPIRE `service.gdi-sh.de/SH_INSPIREDOWNLOAD_AI_CP_ALKIS` | CC BY 4.0 | Kiel: Flur 17, Flurstück 335 (nur Kennzeichen und Fläche) |
| Bayern | – | – | Flurstücksdienste nur mit Anmeldung und gegen Gebühr; offen ist ein Kartenbild ohne Nummern (seit 1.175.0 als Kartenebene „Flurstücksgrenzen“, ALKIS-Parzellarkarte CC BY 4.0) |

Antwortzeiten 0,4 bis 1,4 Sekunden. Die Dienste liefern alle Flurstücke im Suchfenster (2 m); welches den Punkt enthält, prüft die Seite selbst an der Geometrie.

Offen: Nutzung für Hessen und Baden-Württemberg ginge über eine zweite Abfrage (`ave:NutzungFlurstueck`, `nora:v_al_tatsaechliche_nutzung`).

## Nachtrag 10. Dezember 2026: Ersatzweg Hamburg

Die OGC-API `api.hamburg.de/datasets/v1/alkis_vereinfacht` lieferte am Abend des 10. Dezember 2026 keine Objekte mehr (Abbruch nach 20 Sekunden), während der WFS `geodienste.hamburg.de/WFS_HH_ALKIS_vereinfacht` (`ave:Flurstueck`, EPSG:25832, GML) in unter einer Sekunde antwortete. Seitdem fragt `flurstueckAm()` zuerst die API (höchstens acht Sekunden) und danach den WFS (Feld `ersatz` am Land).
