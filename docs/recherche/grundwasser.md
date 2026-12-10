# Grundwasser-Flurabstand am Punkt

Geprüft am 10. Dezember 2026. Für Baugrube und Wasserhaltung zählt, wie tief das Grundwasser steht. Gesucht: offener Dienst je Land mit Punktabfrage und Lizenz.

## Eingebunden (`lib/grundwasser.js`)

| Land | Dienst | Inhalt | Lizenz | Prüfpunkte |
|---|---|---|---|---|
| Berlin | WMS `gdi.berlin.de/services/wms/ua_flurabstand_2020` (Ebene `c_flurabstand2020`) und `ua_zehgw` (Ebene `cd_zehgw_flaechen`) | Flurabstand 2020 in Klassen; zu erwartender höchster Grundwasserstand in m NHN | dl-de/zero-2-0 (Gebührenvermerk des Dienstes) | Alexanderplatz 4 bis 7 m, 32,4 m NHN; Köpenick 1,5 bis 2 m |
| Hamburg | WMS `geodienste.hamburg.de/wms_grundwasserflurabstand` (Ebenen `grundwasserflurabstand_min`, `_max`) | kleinster Flurabstand (hydrologisches Jahr 2018) und größter (2019) in Klassen | dl-de/by-2-0 (Gebührenvermerk des Dienstes), BUKEA | Rathausmarkt 7 bis 10 m; Elbe „Gewässerfläche“ |

Besonderheiten: Berlin liefert JSON nur über WMS 1.3.0 (bei 1.1.1 Vorlagenfehler, wie bei der Denkmalkarte). Hamburg gibt bei großem Ausschnitt mehrere Nachbarflächen zurück; deshalb ein Ausschnitt von rund 6 m und je Ebene der erste Treffer. Fällt in Berlin der zeHGW-Dienst aus, bleibt der Wert leer und der Flurabstand kommt trotzdem.

## Nicht eingebunden

- Niedersachsen (LBEG, NIBIS): technisch gut (Grundwasseroberfläche, Setzungsempfindlichkeit, Bodenklassen), aber die Nutzungsbedingungen geben nur ein einfaches, nicht übertragbares Nutzungsrecht; Veröffentlichung nur mit Genehmigung.
- Nordrhein-Westfalen: Grundwassergleichen nur als Download (1,5 GB, dl-de/zero-2-0), kein Flurabstand am Punkt; die Bodenkarte BK50 nennt Grundwassereinfluss nur für die obersten zwei Meter.
- Bayern, Hessen, Brandenburg und die übrigen: kein offener Dienst gefunden (nicht abschließend).
