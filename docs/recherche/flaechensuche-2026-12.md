# Flächensuche: Solarparks, Rechenzentren, Wohnbau (Recherche 17. Dezember 2026)

Wunsch des Nutzers: „Möglichkeiten und Plätze für potentielle Häuser, RZ-Parks, Solarparks etc. basierend auf den Daten, die zu bekommen sind“. Gemeint ist eine Vorprüfung: wo eine Fläche die Grundbedingungen erfüllt und was sie ausschließt, mit Quellen, ohne Bewertung oder Rangliste. Recherche durch einen Hilfsagenten; „geprüft“ heißt Dienst oder Download selbst abgerufen und Lizenz gelesen.

## Schon eingebunden und wiederverwendbar

Schutzgebiete am Punkt (BfN-WMS in `standort.js`, GeoNutzV), Hochwasser- und Wasserschutzgebiete, Starkregen, Regionalpläne, Windenergiegebiete, Höhe (DGM200), DWD-Globalstrahlung 1 km, Marktstammdatenregister (Energieanlagen), Open Infrastructure Map (nur Bild), Bebauungspläne vieler Länder, freie Gewerbeflächen einzelner Kreise, Breitband.

## Neue Quellen

| Kriterium | Quelle | Zugang | Lizenz (geprüft?) | Abdeckung | Raster | Aufwand |
|---|---|---|---|---|---|---|
| Landbedeckung (Acker, Grünland, Wald, Siedlung, Gewerbe/Industrie, Wasser) | BKG LBM-DE 2024 (1:25.000) | `daten.gdz.bkg.bund.de/produkte/dlm/lbm-de_2024/aktuell/lbm-de2024.utm32s.gpkg.zip` (2,4 GB) | CC BY 4.0 (ja) | bundesweit | 100 m | mittel |
| Straßen, Schienen (EEG-Randstreifen 500 m, BauGB-Streifen 200 m), Gewässer | BKG DLM250 | `…/dlm/dlm250/aktuell/dlm250.utm32s.shape.ebenen.zip` (307 MB) | dl-de/by-2-0 (ja) | bundesweit | 250 m | klein |
| genauer: Fahrbahnrand, Siedlung, Gewerbegebiete | ATKIS Basis-DLM der Länder | je Land (NI, HB, TH, BY CC BY 4.0; BE, HE, NW dl-de/zero; SL, RP, ST dl-de/by) | teils GovData | Länder | 100 m | groß |
| Hangneigung (grob) | BKG DGM200 | `…/dgm/dgm200/aktuell/dgm200.utm32s.tiff.zip` | dl-de/by-2-0 (ja) | bundesweit | 200 m | klein |
| Benachteiligte Gebiete (EEG-Kulisse für Solar) | Brandenburg `data.geobasis-bb.de/geofachdaten/Landwirtschaft/bengeb.zip`; NRW `opengeodata.nrw.de/…/BENA_EPSG25832_Shape.zip`; Saarland WFS Landwirtschaft | Download/WFS | dl-de/by-2-0 bzw. CC BY 4.0 (GovData) | BB, NW, SL | gut | klein |
| Benachteiligte Gebiete, 500-m- und 200-m-Streifen | LfU Bayern WMS `planungsgrundlagen_solar` | nur Bild (kein WFS) | CC BY 4.0 (GovData) | BY | Bild abtasten | mittel |
| amtliche Solar-Flächenkulisse (Vergleich) | Solarkataster NRW `basisflaechen2024`, `priv_flaechen`, `lep_flaechenkulisse` | Geodatabase | dl-de/zero-2-0 (Ordner) | NW | sehr gut | mittel |
| Natura 2000 | EEA, Stand Ende 2024 | `sdi.eea.europa.eu` | CC BY 4.0 laut Katalog; Server 503 am 17.12. | bundesweit | gut | klein |
| Naturschutz-, Landschaftsschutzgebiete, Nationalparke | BfN-WFS `geodienste.bfn.de/ogc/wfs/schutzgebiet` | WFS | GeoNutzV; aus dieser Umgebung 403 | bundesweit | gut | mittel |
| Umspannwerke, Leitungen ab 110 kV | OpenStreetMap (Geofabrik), `power=substation/line` | PBF | ODbL | bundesweit, lückenhaft | Abstandsraster | klein |
| Flächennutzungsplan (Wohnbauflächen) | SH `WFS_SH_PLANUNG`, MV `bauleitplan_wfs`, BB PLIS `plis:FNPFlaechen` | WFS | SH, MV dl-de/by-2-0 (ja); BB ohne Angabe | drei Länder | gut | mittel |
| Baulücken | Köln, Krefeld, Elmshorn, Bretten, Frankfurt (Oder), Landkreis Cham | WFS/WMS | dl-de/zero, CC BY, dl-de/by (GovData) | Einzelstädte | gut | klein je Stadt |

## Nicht nutzbar

- Freie Netzanschlusskapazität: keine offenen, maschinenlesbaren Daten (VNBdigital ohne Lizenz; Transparenzpflichten noch nicht in Kraft). Für Rechenzentren das entscheidende Kriterium.
- Rechenzentrumsregister des Bundes: nur Betreiber mit Zustimmung, keine Lizenz gefunden.
- Abwärmeplattform (§ 17 EnEfG): ohne Lizenzangabe.
- Hausumringe HU-DE (BKG): nur für Behörden.
- Konversionsflächen: kein Datensatz.
- Bodengüte BGR SQR1000: AGB nicht lesbar, sehr grob.

## Umgesetzt (1.169.0, 17. Dezember 2026)

Solarparks wie vorgeschlagen, aber ohne Natura 2000 in der Rasterkarte (EEA gestört) und ohne Bayern (nur Kartenbild). FFH-, Vogelschutz- und Landschaftsschutzgebiete prüft die Seite am Punkt über den Kartendienst des BfN. Einzelheiten in `docs/bau.md`. Natura 2000 seit 1.185.0 im Raster (über den Kartendienst der EEA, der Download war weiter gestört). Offen: Hangneigung (DGM200); benachteiligte Gebiete weiterer Länder; Rechenzentren und Wohnbau.

## Vorschlag

1. **Freiflächen-Solarparks, bundesweit auf 100 m** (am besten machbar). Vorab in Python auf das 100-m-Gitter des Zensus gerechnet, im Browser nur angezeigt:
   - Kulisse: 500-m-Streifen an Autobahnen und Schienen (DLM250), 200-m-Streifen nach § 35 BauGB, benachteiligte Gebiete in BB, NW, SL (BY als Bild).
   - Ausschlüsse: Natura 2000, Naturschutzgebiete, Nationalparke, Wald, Wasser, Siedlung (LBM-DE), festgesetzte Überschwemmungsgebiete.
   - Hinweise ohne Wertung: Landschaftsschutzgebiet, Hangneigung, Globalstrahlung, Abstand zum nächsten Umspannwerk.
   - Grenzen: Netzkapazität unbekannt, geschützte Biotope fehlen, benachteiligte Gebiete nicht in allen Ländern offen. NRW als Probe gegen die amtliche Kulisse.
2. **Rechenzentren** (**umgesetzt 1.173.0** als Vorprüfung am Punkt, `v1/rechenzentrum`): nur Ausschlüsse und Hinweise (Gewerbe- und Industrieflächen, Hochwasserfreiheit, Abstand zu Umspannwerken ab 110 kV, Breitband, Gewässer); dass die Netzkapazität fehlt, muss sichtbar dabei stehen.
3. **Wohnbau** (**umgesetzt 1.183.0** als Vorprüfung am Punkt, `v1/wohnbau`): Ausschlüsse bundesweit; positive Flächen nur als FNP in SH und MV (BB ohne Lizenz) und Baulücken in einzelnen Städten.

Offen vor dem Bau: EEA-Download erneut abrufen (503), BfN-WFS aus anderer Umgebung prüfen, BGR-AGB im Wortlaut, PLIS-Lizenz im Metadatensatz.
