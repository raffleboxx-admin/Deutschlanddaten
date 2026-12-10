# Denkmalschutz am Punkt: Prüfstand der Landesdienste (10. Dezember 2026)

Gesucht: je Land ein offener Kartendienst der Denkmalbehörde, der am Punkt abfragbar ist und eine klare offene Lizenz nennt.

| Land | Dienst | Lizenz | Ergebnis |
|---|---|---|---|
| Hamburg | WMS `geodienste.hamburg.de/HH_WMS_Denkmalschutz` (Baudenkmal, Ensemble, Gartendenkmal, Welterbe) | dl-de/by-2-0 | eingebunden; Rathaus und Speicherstadt geprüft. Bodendenkmäler liegen in einem zweiten Dienst (`HH_WMS_Denkmal_public`), noch nicht eingebunden |
| Berlin | WMS `gdi.berlin.de/services/wms/denkmale` | dl-de/zero-2-0 | eingebunden; nur WMS 1.3.0 liefert JSON, bei mehreren Ebenen mehrere Dokumente hintereinander; Brandenburger Tor geprüft |
| Hessen | WMS `geodienste.denkx.de/geoserver/denkx/wms` | dl-de/by-2-0 (laut Metadatensatz im GDI-DE-Katalog, Quellenvermerk LfDH) | eingebunden; Römerberg geprüft |
| Niedersachsen | WMS des Denkmalatlas | Datensatz CC BY 4.0, Dienst nennt „restricted“ | nicht eingebunden, Widerspruch ungeklärt |
| Brandenburg | `gis-bldam-brandenburg.de/ows/` | dl-de/by-2-0 | Bodendenkmale vollständig, Baudenkmale nur für die Gebiete der gedruckten Denkmaltopographien; nicht eingebunden |
| Saarland | ArcGIS-WMS des Geoportals | CC BY 4.0 | antwortet, in der Prüfung kein Treffer; nicht eingebunden |
| Bayern | `geoservices.bayern.de/od/wms/gdi/v1/denkmal` | CC BY-ND 4.0 | Lizenz nicht auf der Liste |
| Schleswig-Holstein | Denkmalliste als JSON/CSV | CC BY 4.0 | ohne Koordinaten |
| Bremen, Sachsen-Anhalt | WMS/WFS | „CC-BY“ ohne Version | nein |
| NRW, Rheinland-Pfalz, Baden-Württemberg, Mecklenburg-Vorpommern, Sachsen, Thüringen | – | – | kein offener Landesdienst gefunden (nicht abschließend) |

Die Punktabfrage arbeitet mit einem Fenster von rund 60 m und der Toleranz des Dienstes; ein Treffer kann das Nachbargebäude sein.

## Nachtrag 10. Dezember 2026: Bodendenkmalpflege Hamburg

Der zweite Hamburger Dienst `geodienste.hamburg.de/HH_WMS_Denkmal_public` (Archäologisches Museum Hamburg, dl-de/by-2-0 laut Dienst und Transparenzportal) ist eingebunden: Bodendenkmäler, Grabungsschutzgebiete, Hügelgräbergruppen, historische Orts- und Stadtkerne, archäologische Vorbehalts- und Erwartungsflächen. Nicht abgefragt: Untersuchungsflächen, archäologisch bedeutsame Landschaften, weitere Fundplätze. Erwartungs- und Vorbehaltsflächen setzen `in_denkmal` nicht auf wahr. Geprüft am Rathausmarkt (Stadtkern Altstadt, Nr. 3329).
