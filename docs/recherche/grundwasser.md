# Grundwasser-Flurabstand am Punkt

Geprüft am 10. Dezember 2026. Für Baugrube und Wasserhaltung zählt, wie tief das Grundwasser steht. Gesucht: offener Dienst je Land mit Punktabfrage und Lizenz.

## Eingebunden (`lib/grundwasser.js`)

| Land | Dienst | Inhalt | Lizenz | Prüfpunkte |
|---|---|---|---|---|
| Berlin | WMS `gdi.berlin.de/services/wms/ua_flurabstand_2020` (Ebene `c_flurabstand2020`) und `ua_zehgw` (Ebene `cd_zehgw_flaechen`) | Flurabstand 2020 in Klassen; zu erwartender höchster Grundwasserstand in m NHN | dl-de/zero-2-0 (Gebührenvermerk des Dienstes) | Alexanderplatz 4 bis 7 m, 32,4 m NHN; Köpenick 1,5 bis 2 m |
| Hamburg | WMS `geodienste.hamburg.de/wms_grundwasserflurabstand` (Ebenen `grundwasserflurabstand_min`, `_max`) | kleinster Flurabstand (hydrologisches Jahr 2018) und größter (2019) in Klassen | dl-de/by-2-0 (Gebührenvermerk des Dienstes), BUKEA | Rathausmarkt 7 bis 10 m; Elbe „Gewässerfläche“ |

Besonderheiten: Berlin liefert JSON nur über WMS 1.3.0 (bei 1.1.1 Vorlagenfehler, wie bei der Denkmalkarte). Hamburg gibt bei großem Ausschnitt mehrere Nachbarflächen zurück; deshalb ein Ausschnitt von rund 6 m und je Ebene der erste Treffer. Fällt in Berlin der zeHGW-Dienst aus, bleibt der Wert leer und der Flurabstand kommt trotzdem.

## Nicht eingebunden

- Niedersachsen (LBEG, NIBIS): technisch gut (Grundwasseroberfläche, Setzungsempfindlichkeit, Bodenklassen), aber die Nutzungsbedingungen geben nur ein einfaches, nicht übertragbares Nutzungsrecht; Veröffentlichung nur mit Genehmigung. Nachtrag 11. Dezember 2026: Die Metadaten der BK50 und der Karten sulfatsaurer Böden (NIBIS, Stand Juni 2026) nennen ausdrücklich CC BY 4.0; diese drei sind deshalb in `v1/boden` eingebunden (mit mittleren Grundwasserständen der BK50). Die übrigen Karten je Datensatz prüfen.
- Nordrhein-Westfalen: Grundwassergleichen nur als Download (1,5 GB, dl-de/zero-2-0), kein Flurabstand am Punkt; die Bodenkarte BK50 nennt Grundwassereinfluss nur für die obersten zwei Meter.
- Bayern, Hessen, Brandenburg und die übrigen: kein offener Dienst gefunden (nicht abschließend).

# Bohrungen im Umkreis (`lib/bohrungen.js`)

| Land | Dienst | Inhalt | Lizenz |
|---|---|---|---|
| Nordrhein-Westfalen | OGC-API `ogc-api.nrw.de/brgnrw/v1/collections/Bohrungen` | Kennung, Länge, Datum, Zweck (Schlüsselliste `codelist_drillingPurpose`), Freigabe der Schichtdaten | dl-de/by-2-0 (Lizenzverweis des Dienstes) |
| Sachsen | `luis.sachsen.de/arcgis/…/geologie/bohrungen/MapServer` (REST-Abfrage der Ebene 0; der WMS trifft Punkte nur pixelgenau) | Kennung, Endteufe, Jahr aus der Kurzbezeichnung, Verweis auf das Datenblatt, Zugriff laut Legende | dl-de/by-2-0 (Gebührenvermerk des WMS) |

Geprüft: Köln Dom 57 Bohrungen in 300 m, Bochum 251 in 1 km, Dresden Altstadt 304 in 300 m, Freiberg 77. Nicht eingebunden: Hamburg (`bohrarchiv_geothermie` ohne Lizenzverweis), Baden-Württemberg (LGRB, AGB mit Kostenpflicht), BGR-Bohrpunktkarte (kein dokumentierter Dienst). NRW bietet daneben Geothermie-Eignung und die Bodenkarte BK50 als WMS (dl-de/by-2-0); beides ist noch nicht eingebunden.

## Bodenkarten der Länder (10. Dezember 2026)

Eingebunden in `v1/boden`:

- Nordrhein-Westfalen: `https://www.wms.nrw.de/gd/bk050` (IS BK50, dl-de/by-2-0 laut Metadatensatz AB0F265C-DABE-4BCD-869A-D97DC328C141). Jede Ebene liefert bei GetFeatureInfo dieselben rund 100 Felder der Kartiereinheit. Klartext: `TYP_TEXT`, `ART_TEXT`, `EIN_TEXT`, `SBDA_TXT`, `BBODSCHV`. Schlüssel: `GW_STUFE` (0 bis 6; `GW_TIEFE` nennt die Klassenmitte in dm: 6, 10,5, 16,5, 25, 50), `SW_STUFE` mit `SW_CODE` (SW oder SH), `SIC` (Versickerung), `VER_KLA` (Verdichtung). Die Zuordnung zu den Legendentexten wurde über 140 und 120 Zufallspunkte geprüft: Farbe im Kartenbild gegen Farbe in der Legende. Belegt: `sic_1` grundnass, `sic_2` staunass, `sic_4` ungeeignet, `sic_6` bedingt geeignet, `sic_8` geeignet; `VER_KLA` 5 gering, 6 und 7 mittel, 8 und 9 hoch, 10 sehr hoch, 12 extrem hoch; Staunässe 0, 2, 3. Nicht belegt und deshalb ohne Text: übrige `sic_`-Werte, `VER_KLA` unter 5 und 11. Felder ohne belegte Einheit (`KF`, `NFK`) bleiben weg. Im Stadtgebiet (Köln) ist nichts kartiert.
- Sachsen: `https://luis.sachsen.de/arcgis/services/boden/bk50/MapServer/WMSServer`, Ebene `1` (dl-de/by-2-0 laut Dienst). Texte `LEG_TXT`, `LBA_TXT`, `SME_TXT` in Umschrift ohne Umlaute; `GWS`, `VNG` sind Schlüssel ohne Legende und bleiben weg.
- Bayern: `https://www.lfu.bayern.de/gdi/wms/boden/uebk25`, Ebene `kartiereinheiten_uebk25` (CC BY 4.0, Namensnennung „Datenquelle: Bayerisches Landesamt für Umwelt, www.lfu.bayern.de“). Nur der Text der Kartiereinheit; Städte als „Bebaute Flächen“.

Nicht nutzbar: Niedersachsen (LBEG, Genehmigung), Baden-Württemberg (LGRB, keine offene Lizenz; Nachtrag 13. Dezember 2026: die hydrogeologische Karte HK50 des LGRB steht unter dl-de/by-2-0, siehe `luecken-2026-12.md`). Brandenburg (`inspire.brandenburg.de/services/boart_wms` leitet um) und die übrigen Länder sind noch nicht geprüft.

Ebenfalls gesehen: Geothermie-Dienst NRW (`https://www.wms.nrw.de/gd/GT`, frei mit Quellenhinweis, aber ohne benannte Lizenz in den Fähigkeiten); nicht eingebaut.

Nachtrag 11. Dezember 2026, ebenfalls in `v1/boden`:

- Hessen: `https://geodienste-umwelt.hessen.de/arcgis/rest/services/inspire/boden/MapServer/identify`, Ebenen 4 und 5 (`BODENEINHEIT, SUBSTRAT, GRUPPE, UNTERGRUPPE, MORPHOLOGIE`). CC BY 4.0 laut Fees des zugehörigen WMS, mit Quellenvermerk. Der Paralleldienst `boden/bfd50` verbietet laut Recherche die kommerzielle Nutzung und wird nicht verwendet.
- Rheinland-Pfalz: `https://mapserver.lgb-rlp.de/cgi-bin/in_bfd50`, Ebene `BODENHAUPTGRUPPE`, GML (`EINHEIT, HAUPTGRUPPE, GRUPPE, UNTERGRUPPE`). dl-de/by-2-0 laut Dienst, Vermerk „©LGB-RLP (Jahr des Datenbezugs), dl-de/by-2-0, https://www.lgb-rlp.de [Daten bearbeitet]“.
- Berlin: `https://gdi.berlin.de/services/wms/ua_bodengesellschaften_2020`, Ebene `bodengesellschaften2020`, WMS 1.3.0, JSON. dl-de/zero-2-0. Blockkarte; auf Straßenflächen leer.
- Brandenburg: `https://inspire.brandenburg.de/services/bokarten_wms`, Ebene `bk50` (dl-de/by-2-0) antwortete an acht Punkten im Land mit „Search returned no results“; nicht eingebaut.

Bohrungen Berlin: `https://gdi.berlin.de/services/wfs/bohrdaten`, Typ `bohrdaten:bohrpunkte` (dl-de/zero-2-0), Felder `langname, endteufe, bohrbeginn, bohrverfahren, profil`; in `v1/bohrungen` eingebaut.
