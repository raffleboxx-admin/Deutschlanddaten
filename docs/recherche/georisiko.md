# Bergbau und Georisiken am Punkt

Geprüft am 10. Dezember 2026. Frage: Welche Länder bieten einen offenen Dienst, der am Punkt sagt, ob Altbergbau, Hohlräume, Rutschungen, Erdfälle oder eine Erdbebenzone verzeichnet sind? Maßstab: abfragbar ohne Anmeldung, Lizenz ausdrücklich offen.

## Eingebunden (`lib/georisiko.js`, Register `LAENDER`)

| Land | Dienst | Themen | Lizenz | Prüfpunkte |
|---|---|---|---|---|
| Sachsen | WMS `geodienste.sachsen.de/wms_oba_hohlraumkarte/guest`, Ebenen `unterirdischehohlraeume`, `grubenbauen`, Format `application/geo+json` | Hohlraumgebiete, Grubenbaue unter Bergaufsicht | dl-de/by-2-0 (GDI-DE-Katalog), Sächsisches Oberbergamt | Freiberg Treffer, Leipzig leer |
| Brandenburg | WMS `inspire.brandenburg.de/services/bergbau_wms`, Ebenen `bgbaubeschr`, `altbergbaugebiete`, `pufferzonen_50m`, `fl_bergaufsicht`, Format `text/plain` | Baubeschränkungsgebiete, Altbergbau, Bergaufsicht | dl-de/by-2-0 (Zugriffsbedingungen des Dienstes), LBGR | 52,1401 N 12,7265 O Treffer, Potsdam leer |
| Bayern | WMS `www.lfu.bayern.de/gdi/wms/geologie/georisiken`, sechs Ebenen `ghk_…`, Format `text/xml` | Gefahrenhinweiskarte: Senkung, Dolinen/Erdfälle, Rutschung, Hanganbruch, Stein- und Blockschlag | CC BY 4.0 (Gebührenvermerk des Dienstes), LfU | 49,774 N 11,403 O Treffer, München leer |
| Rheinland-Pfalz | WMS `mapserver.lgb-rlp.de/cgi-bin/mc_erdbeben`, Ebenen `Erdbebenzonen`, `Untergrundklassen`, Format GML | Erdbebenzone, geologische Untergrundklasse | dl-de/by-2-0, Vermerk „©LGB-RLP (Jahr), dl-de/by-2-0, https://www.lgb-rlp.de [Daten bearbeitet]“ | Koblenz Zone 1, Mainz Zone 0 |
| Nordrhein-Westfalen | OGC-API `ogc-api.nrw.de/inspire-nz-gdu/v1`, Sammlungen `planquadrate` und `hazardarea` | Erdbebengefährdung (mit Bodenbeschleunigung und Intensität), seismisch aktive Störung, Erdfall, Subrosionssenke, Karstgebiet, Gasaustritt in Bohrungen | dl-de/by-2-0 (Lizenzverweis des Dienstes), Geologischer Dienst NRW | Bochum Gasaustritt, Köln Erdbeben, 52,1612 N 7,9952 O Erdfall und Karst |
| Sachsen-Anhalt (seit 12. Dezember 2026) | ArcGIS-REST `geodatenportal.sachsen-anhalt.de/arcgis/rest/services/LAGB/LAGB_Geogefahren_G2_OpenData/MapServer`, Abfrage am Punkt in Ebene 12 (potenzielle Gefahrengebiete Subrosion, Feld `_stratigrafie`), 111 und 113 (Ereignisraster 250 m und 1 km, Feld `anz_ereignisse`); `LAGB_Bergbau_Rohstoffe_BR1_OpenData` Ebene 21 (Bergbauberechtigungen) und 25 (Bodenschatz, Verknüpfung über `tid`) | Subrosion, Erdfälle und Senkungen als Zahl je Zelle, Bergbauberechtigungen | CC BY 4.0 (Metadaten bei GovData und metaver), Vermerk „© Jahr LAGB ST“ | 51,50 N 11,15 O Zechstein, 4 Ereignisse; 52,30 N 11,45 O Zielitz II; 51,10 N 11,83 O Bad Kösen und Röt; Magdeburg leer |

Besonderheiten:

- NRW zeigt die Gefährdungen aus Datenschutzgründen nicht grundstücksgenau, sondern als schematisch gesetzte Symbole (rund 50 m groß) in Planquadraten von 500 m. Deshalb wird erst das Planquadrat am Punkt geholt und dann gelesen, welche Symbole in dessen (um ein Zehntel eingezogenem) Ausschnitt liegen. Die Aussage gilt für das Quadrat. Bergbau enthält die Bürgerversion nicht.
- Bayern antwortet bei `text/plain` mit HTTP 400, deshalb `text/xml`; ohne Treffer kommt eine leere `FeatureInfoResponse`.
- Sachsen: Die Ebene `sperrbereiche_lmbv` (geotechnische Sperrbereiche) wird nicht abgefragt.
- Sachsen-Anhalt: Unter den Rechteinhabern der Bergbauberechtigungen stehen 14 Privatpersonen und Einzelkaufleute (von 129 Namen); übernommen werden nur Namen, die das Firmenmuster `FIRMA` erkennt. Die Ebenen „Erdbeben in Sachsen-Anhalt“ (116) und die Geothermie- und Bodendienste des LAGB sind nicht in `v1/georisiko`.
- Sachsen: Der INSPIRE-Dienst „Gebiete mit naturbedingten Risiken“ (GeoSN, dl-de/by-2-0) führt eine Gefahrenkarte Subrosion, liefert am Punkt aber nur eine Kennung ohne Klasse (`0029_Subrosionsgefaehrdung_3`) und wird deshalb nicht genutzt; seine Flächen der Hochwasser 2002, 2006 und 2013 wären ein Kandidat für `v1/wasserrecht`. Der zugehörige WFS antwortet unter der Adresse aus dem Katalog mit einer 404-Seite.
- Brandenburg: Die Gruppenebene `altbergbau` fasst `altbergbaugebiete` und `pufferzonen_50m` zusammen; abgefragt werden die Einzelebenen.

## Nicht eingebunden

Für die übrigen neun Länder wurde kein offener Dienst mit Punktabfrage und Lizenz gefunden. Bundesweit: Die Erdbebenzonen nach DIN (GFZ) und die Schnee- und Windzonen (DIBt) sind nicht zur Weiterverwendung freigegeben. NRW bietet die Erdbebenzonen zusätzlich als Download an; die OGC-API deckt den Bedarf bereits ab.

## Grenzen

Hinweiskarten in Übersichtsmaßstäben. Kein Eintrag heißt nicht, dass der Untergrund unbedenklich ist. Die Seite schreibt deshalb nie „unbedenklich“ und verweist auf Bergbehörde und Baugrundgutachten.

## Geprüft und nicht nutzbar (11. Dezember 2026)

- Nordrhein-Westfalen: Die CSV-Dateien der Bezirksregierung Arnsberg unter `extra.bra.nrw.de/opendata` antworten mit 404; die Bergbauberechtigungen kommen deshalb aus der OGC-API. Die Bodenbelastungskarte (stobo) lieferte an Prüfpunkten keine Treffer.
- Schleswig-Holstein: Die Datei der Subrosionssenken antwortet mit 404, ein Dienst wurde nicht gefunden.
- Niedersachsen: Grundwasserhöhen nur in m NHN (kein Flurabstand), artesische Gebiete mit Personennamen und ortlosen Treffern.
- Stadt Herne: offenes Altlastenkataster (dl-de/zero-2-0, auch Bombentrichter), zweimal in Wartung; später erneut prüfen.
