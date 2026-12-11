# Bebauungsplan am Punkt: Prüfung der Landesdienste

Stand 10. Dezember 2026. Alle Angaben aus Abrufen dieses Tages (Capabilities, Metadaten, Punktabfragen mit und ohne Plan).
Einen bundesweiten Dienst gibt es nicht. Eingebunden in `lib/bebauungsplan.js` (Register `LAENDER`):

| Land | Dienst | Lizenz (Fundstelle) | Abdeckung |
|---|---|---|---|
| Hamburg | WMS `geodienste.hamburg.de/HH_WMS_Bebauungsplaene`, Ebene `hh_hh_festgestellt`, Textantwort | dl-de/by-2-0 (Fees) | Stadtstaat |
| Berlin | WFS `gdi.berlin.de/services/wfs/bplan`, `bplan:b_bp_fs`, CQL INTERSECTS | dl-de/zero-2-0 (Fees) | Stadtstaat |
| Nordrhein-Westfalen | OGC API `ogc-api.nrw.de/inspire-lu-bplan/v1`, Sammlung `spatialplan` | dl-de/by-2-0 (Link license) | 288 Gemeinden, freiwillig |
| Brandenburg | WMS `plis-bb.de/…/bebauungsplaene_wms/ows`, `bp_rechtswirksam_flaechen` | dl-de/by-2-0 (nur im Metadatensatz) | 372 Gemeinden, Zweitbestand der Landesplanung, ohne Dokument |
| Baden-Württemberg | WMS `geoportal-raumordnung-bw.de`, `bplgelt` | dl-de/by-2-0 (Fees), Vermerk mit Stand | 730 Gemeinden, Regierungsbezirk Stuttgart fehlt, ohne Dokument |
| Thüringen | WFS `geoproxy.geoportal-th.de/…/kommunal/komm_wfs`, `kommunal:komm_bp`, nur UTM32 | CC BY 4.0 (Fees) | Teil der Gemeinden, auch Satzungen |
| Mecklenburg-Vorpommern | WFS `geodaten-mv.de/dienste/bauleitplan_wfs`, `sm:B_Plan_wfs`, UTM33 | dl-de/by-2-0 (AccessConstraints) | 702 Gemeinden, ohne Anspruch auf Vollständigkeit |
| Schleswig-Holstein | WFS `service.gdi-sh.de/WFS_SH_PLANUNG`, `xplan:BP_Plan`, UTM32 | dl-de/by-2-0 (Fees) | 91 Gemeinden, 700 Pläne, davon 393 Flensburg; Dokumentverweise relativ |

Besonderheiten: In NRW enthält die Sammlung auch Flächennutzungspläne und Pläne im Verfahren (Filter Planart 1000, Verfahrensstand 4000).
Der Berliner WMS wirft mit `application/json` einen Vorlagenfehler, deshalb der WFS. Hamburg liefert die volle Geometrie mit (bis rund 300 KB).
Das Feld `bearbeiter` in Baden-Württemberg enthält Namenskürzel und wird nicht durchgereicht.

Nicht eingebunden (Register `OHNE`):

- Bayern: `gdiserv.bayern.de/bauleitplanung/wms` funktioniert, Lizenz CC BY-ND 4.0, nur teilnehmende Kommunen (München und Nürnberg ohne Treffer).
- Sachsen: RAPIS (`rapis.ipm-gis.de`) funktioniert, nennt aber keine Lizenz („Allgemeine und Besondere Benutzungshinweise“).
- Sachsen-Anhalt: `xplan2.geodatenportal.sachsen-anhalt.de`, 5.670 Pläne, keine Lizenz.
- Bremen: Dienst funktioniert, „CC-BY“ ohne Version. Bremerhaven nicht geprüft.
- Saarland: Rechte laut Dienst bei den Gemeinden.
- Hessen, Niedersachsen: kein landesweiter Dienst, nur Dienste einzelner Gemeinden.
- Rheinland-Pfalz (seit 11. Dezember 2026 eingebunden): OGC-API `geoportal.rlp.de/spatial-objects/557/collections/gdi-rp:bplan_polygon`, ein Register der Plan-Metadaten, die Gemeinden an die GDI-RP melden (14.954 Einträge im Dezember 2026). Felder `title` (meist „Name - Gemeinde“), `abstract`, `responsible_party_name`, `link` (Metadaten); kein Datum der Rechtskraft, kein Plandokument. `limit` nur 1, 5, 10, 20, 50, 100, … BBOX Länge, Breite; liefert Schnitt mit dem Kasten, Punkt in Fläche prüft `rlpAusJson`. Mainz, Trier, Kaiserslautern und Ludwigshafen fehlen. Lizenz der Dienste laut GovData dl-de/by-2-0.

## Städte mit eigenem Dienst (11. Dezember 2026)

In Ländern ohne landesweiten Dienst helfen Dienste großer Städte. Register `STAEDTE` in `lib/bebauungsplan.js` (Schlüssel: Kreis), Vorrang vor `LAENDER`.

- **Frankfurt am Main** (06412): WFS `planas.frankfurt.de/wfs/bebauungsplaene_geltungsbereiche` (QGIS-Server), Ebenen `bplan_rv` (rechtsverbindlich) und `bplan_iv` (im Verfahren), in einer Abfrage. Felder `projekt_nr`, `titel` (teils „Ohne Titel“, dann „Plan <Nummer>“), `typ`, `status`, `inkrafttreten`, `link_planas`. dl-de/by-2-0 laut GovData. BBOX in EPSG:4326 als Länge, Breite.
- **Dresden** (14612): WFS `kommisdd.dresden.de/net3/public/ogc.ashx`, NodeId 489 (`cls:L354`, Bebauungspläne) und 759 (`cls:L575`, VE- und VB-Pläne). Felder `name1`, `name2`, `schluessel`, `korr_nr` (Änderung), `verf_art`, `plan_stand` („In Kraft getreten“ und Verfahrensstände), `ab_dat`. dl-de/by-2-0. Koordinaten als Breite, Länge. Im Dezember 2026 rund 380 Bebauungspläne und 160 VE-/VB-Pläne.
- **Freiburg im Breisgau** (08311, Vorrang vor dem Teilbestand Baden-Württembergs): WFS `geoportal.freiburg.de/wfs/stpla_bplan/wfs_mapfile/geltungsbereiche`, Ebene `ms:geltungsbereiche` (nur in Kraft), GeoJSON. Felder `plannr`, `planbez` (Art und Name in Anführungszeichen), `status_enm`, `datum`, `ausfertigung_laden`, `begruendung_laden`. dl-de/by-2-0, Vermerk „Datengrundlage: Stadt Freiburg, www.freiburg.de“.
- **Landkreis Fulda** (06631): WFS `gmsck09.kc-systemhaus.de/geoserver/BPLKFD/wfs`, Ebene `BPLKFD:BP_LKFD`, GeoJSON, 2.879 Einträge aus 23 Kommunen. Felder `PLAN_NAME` (Unterstriche, Umlaute umschrieben), `PLAN_NR`, `PLAN_ART` (auch Innen- und Außenbereichssatzungen), `DAT_RECHT`, `GMD`, `LINK_SONST` (Planurkunde), `LINK_BEGRUENDUNG`. Laut Metadaten alle rechtskräftigen Pläne und Satzungen der Kommunen. CC0 laut GovData.
- Geprüft, nicht erreichbar: **Kreis Kleve** und **Kreis Wesel** (XPlanSyn-WFS des KRZN, dl-de/zero-2-0): Die Cloud-Sitzung bekommt nur eine Seite „Zugriff ist derzeit nicht möglich“.
- Kandidaten für später: die Vogelsberger Gemeinden (je ein Dienst, CC0), Göttingen und Memmingen (nur Dateien), Stuttgart (nur Web-Karte).
- Geprüft, nicht eingebunden: **München** (WFS `gsm_wfs:vagrund_baug_umgriff_opendata`, nur Plannummern ohne Stand, Pläne in Kraft und in Aufstellung gemischt), **Nürnberg** (ArcGIS-Dienst `BISS_MP_F_V` antwortet „Service not found“), **Stuttgart** (nur Web-Karte), **Mainz** (Lizenzangaben widersprüchlich).
