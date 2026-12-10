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

Besonderheiten:

- NRW zeigt die Gefährdungen aus Datenschutzgründen nicht grundstücksgenau, sondern als schematisch gesetzte Symbole (rund 50 m groß) in Planquadraten von 500 m. Deshalb wird erst das Planquadrat am Punkt geholt und dann gelesen, welche Symbole in dessen (um ein Zehntel eingezogenem) Ausschnitt liegen. Die Aussage gilt für das Quadrat. Bergbau enthält die Bürgerversion nicht.
- Bayern antwortet bei `text/plain` mit HTTP 400, deshalb `text/xml`; ohne Treffer kommt eine leere `FeatureInfoResponse`.
- Sachsen: Die Ebene `sperrbereiche_lmbv` (geotechnische Sperrbereiche) wird nicht abgefragt.
- Brandenburg: Die Gruppenebene `altbergbau` fasst `altbergbaugebiete` und `pufferzonen_50m` zusammen; abgefragt werden die Einzelebenen.

## Nicht eingebunden

Für die übrigen elf Länder wurde kein offener Dienst mit Punktabfrage und Lizenz gefunden. Bundesweit: Die Erdbebenzonen nach DIN (GFZ) und die Schnee- und Windzonen (DIBt) sind nicht zur Weiterverwendung freigegeben. NRW bietet die Erdbebenzonen zusätzlich als Download an; die OGC-API deckt den Bedarf bereits ab.

## Grenzen

Hinweiskarten in Übersichtsmaßstäben. Kein Eintrag heißt nicht, dass der Untergrund unbedenklich ist. Die Seite schreibt deshalb nie „unbedenklich“ und verweist auf Bergbehörde und Baugrundgutachten.
