# Bauer: Warteschlange abarbeiten

Eingerichtet am 14. Dezember 2026 auf Wunsch des Nutzers: Ein Sucher findet offene Daten aller Ebenen, ein Bauer baut sie automatisch ein.

- **Sucher:** `python3 tools/entdeckung/suche.py` liest GovData (Kataloge von Bund, Ländern, Kommunen und GDI-DE) und schreibt `docs/entdeckung/warteschlange.json` und `warteschlange.md`. Einträge behalten ihren Status über Läufe hinweg. Läuft zu Beginn jedes Bauer-Laufs, wenn der Stand der Schlange älter als 7 Tage ist.
- **Bauer:** eine geplante Aufgabe startet regelmäßig eine neue Sitzung mit dem Auftrag, diese Datei zu befolgen.

## Zuerst der Wächter (seit 24. Dezember 2026)

Vor der Warteschlange: `node tools/pruefung/waechter.mjs`. Er prüft 12 Schnittstellen in den 16 Landeshauptstädten gegen die letzte Abdeckungsprüfung und schreibt `docs/analyse/waechter.md` und `waechter.json` (seit wann etwas ausfällt). Grund: Am 24. Dezember fielen 21 von 145 Stichproben aus, ohne dass es jemand bemerkt hätte (`docs/analyse/agenten-2026-12.md`).

- Fällt etwas zum ersten Mal aus: nur vermerken. Meist ist es der Dienst des Landes.
- Fällt dieselbe Kombination länger als drei Tage aus (`seit` in `waechter.json`; der Wächter läuft täglich im Daten-Workflow, der Bauer seit 24. Dezember 2026 nur montags, mittwochs und freitags): Ursache suchen (Dienst von Hand abfragen, Adresse oder Ebenen geändert?) und beheben. Das zählt als einer der drei Einträge des Laufs und geht vor.
- Die Meldung am Ende nennt die Zahl der Ausfälle und was länger als drei Tage ausfällt.

## Ablauf eines Bauer-Laufs

1. `CLAUDE.md` lesen, dann diese Datei. Zweig auf `origin/main` bringen (`git fetch origin main && git merge --ff-only origin/main`, sonst neu von `origin/main`).
2. Ist `stand` in `warteschlange.json` älter als 7 Tage: `python3 tools/entdeckung/suche.py`.
3. Die obersten **höchstens 3** Einträge mit `status: offen` und `punkte > 0` nehmen. Die Punkte gewichten seit 24. Dezember 2026, in wie vielen Blickwinkeln der Nutzer (`BLICKWINKEL` in `tools/pruefung/abdeckung.mjs`) ein Thema vorkommt; nach einer neuen Abdeckungsprüfung `python3 tools/entdeckung/suche.py --nur-bewerten`. Frage vor jedem Einbau: Beantwortet das eine Frage, die jemand an seiner Adresse stellt? Wenn nicht, zurückstellen, auch wenn der Dienst funktioniert. Je Eintrag:
   - Ist der Rechner des Dienstes gar nicht erreichbar (Verbindung bricht ab, auch andere Dienste desselben Rechners fallen aus): Eintrag **offen** lassen, in `notiz` Datum und „nicht erreichbar“ ergänzen und den nächsten Eintrag nehmen. Erst nach drei solchen Läufen `zurückgestellt`.
   - Dienst selbst prüfen: GetCapabilities, eine Abfrage am Punkt (WMS GetFeatureInfo, WFS GetFeature mit kleiner BBOX, OGC API items) an zwei Orten im Gebiet. Antwortet der Dienst nicht oder liefert nichts Brauchbares: `status: zurückgestellt`, `notiz` mit Grund.
   - Lizenz im Metadatensatz (GDI-DE-Katalog, `gmd:otherConstraints`) oder in den Capabilities wörtlich prüfen. Zulässig nach den Regeln in `CLAUDE.md` (offen, CC BY ohne Version, Klasse „nur nicht kommerziell“ mit allem, was dazugehört). Sonst `status: abgelehnt`, `notiz` mit Wortlaut.
   - Personennamen und Kontaktdaten in den Feldern nie ausgeben.
   - Passt der Dienst zu einer vorhandenen Schnittstelle (`themen`), dort als Land, Kreis oder Stadt eintragen, wie die vorhandenen Einträge es vormachen (Register `LAENDER`, `STAEDTE` usw.; `OHNE`-Texte anpassen). Ein neues Thema (`neu:…`) nur, wenn es einer Nutzerfrage an der Adresse dient (`docs/recherche/bedarf.md`) und als Punkt oder Fläche über `v1/karte` (Register `EBENEN`, `KE`) passt; sonst `status: zurückgestellt` mit Begründung.
   - Test in der Datei des Bereichs, Eintrag in `public/quellen.html` (danach `python3 tools/quellen/build.py`), Doku im passenden `docs/`-Abschnitt, bei Lücken `docs/recherche/luecken-2026-12.md`.
   - In `warteschlange.json` `status: eingebaut`, `bearbeitet: <Datum>`, `notiz: <Schnittstelle, was>`.
4. Doppelte oder gleichartige Einträge (gleicher Rechner, gleiches Thema) gleich mit erledigen oder auf denselben Status setzen.
5. `npm test` muss grün sein. Version in `lib/openapi.js` anheben (`VERSION` und ein Eintrag in `AENDERUNGEN`), committen, pushen und mit `bash tools/betrieb/zusammenfuehren.sh "Titel" text.txt <Version>` zusammenführen. Danach den neuen Punkt auf der Produktion abfragen.
6. Auch wenn nichts eingebaut wurde: die geänderte `warteschlange.json` (Status, Notizen) zusammenführen, damit der nächste Lauf nicht dieselben Einträge prüft.

## Vor jedem Lauf: veraltete Daten

`curl -s https://lagebild-dah.pages.dev/api/status` lesen. Steht `vergabe` unter `ueberfaellig`, `python3 tools/vergabe/build.py` laufen lassen und `public/data/vergabe.json` mit zusammenführen. Grund: Der Bekanntmachungsservice (oeffentlichevergabe.de) beantwortet Abrufe von den Rechnern von GitHub seit Mitte Dezember 2026 nicht (Zeitüberschreitung im Daten-Workflow), aus der Cloud-Sitzung schon. Fällt der Workflow aus einem anderen Grund aus, die Ursache in der Zusammenfassung nennen.

## Bekannte Quellen zur Nachprüfung

Vor der Warteschlange kurz prüfen (ein Abruf je Dienst); antwortet einer richtig, ihn wie einen Eintrag der Warteschlange einbauen und hier streichen:

- Gewerbeflächen Ludwigslust-Parchim und Schwerin (dl-de/by-2-0): `https://geoportal.kreis-lup.de/ows/gdimrh/gewerbeflaechen-lup` und `…-sn`, `REQUEST=GetFeature&TYPENAMES=ms:Gewerbeflaechen`; bis 21. Dezember 2026 Datenbankfehler (msPostGISLayerGetItems). Einbau als Quelle in `tools/angebote/build.py` (Art `gewerbeflaeche`, Kreise 13076 und 13004).
- Baugrundstücke Wesel (dl-de/zero-2-0): `https://geoportal.wesel.de/opendata/Baugrundstuecke/Baugrundstuecke.kmz`; bis 22. Dezember 2026 keine Antwort, seit 23. Dezember 404. Einbau in `tools/angebote/build.py` (Art `baugrundstueck`, Kreis 05170).
- Badegewässer der EEA: siehe `docs/recherche/luecken-2026-12.md`.

## Grenzen

- Nichts bei Cloudflare anlegen, keine Geheimnisse, keine Workflows starten.
- Keine Quelle ohne Lizenz, mit Anmeldung oder Einbindungsverbot. hvv-Echtzeitdaten nicht.
- Nichts erfinden: Was der Dienst nicht liefert, bleibt leer.
- Schlägt ein Test fehl, der nichts mit dem Eintrag zu tun hat, nicht zusammenführen und den Fehler in der Zusammenfassung nennen.
- Höchstens drei Einträge je Lauf, damit jede Änderung prüfbar bleibt.

## Läufe in dieser Sitzung

Seit 18. Dezember 2026 läuft der Bauer als geplante Aufgabe in der Arbeitssitzung des Projekts (nicht mehr in einer eigenen Sitzung, die keine Schreibrechte hatte). Lauf vom 19. Dezember 2026 (1.175.0): ALKIS-Parzellarkarte Bayern eingebaut (Kartenebene Flurstücksgrenzen), Umweltindikatoren NRW und Institutionen Erkrath zurückgestellt.
Lauf vom 20. Dezember 2026 (1.175.3): BK50 Bodenkarte NRW als schon eingebunden markiert (v1/boden), Quellenkataster NRW und Landschaftsräume NRW zurückgestellt. Gewerbeflächen Ludwigslust-Parchim und Schwerin weiter mit Datenbankfehler.
Lauf vom 21. Dezember 2026 (1.182.0): Bodenkarte NRW 1:5.000 (IS BK5, GD NRW, dl-de/by-2-0) in `v1/boden` eingebaut, vorrangig vor der BK50 in ihren kartierten Gebieten (6 Einträge). KRZN-Dienste Stadtkarte und POI (Krefeld, Kreise Kleve, Viersen, Wesel; 10 Einträge) zurückgestellt: nur Kartengrafik und allgemeine POI-Kategorien. Gewerbeflächen Ludwigslust-Parchim weiter Datenbankfehler, Baugrundstücke Wesel weiter ohne Antwort. Sucher nicht neu gelaufen (Stand 14.12., genau 7 Tage).
Lauf vom 22. Dezember 2026 (1.190.0): Sucher neu gelaufen (1.803 Einträge). Regionalpläne Süd-, Mittel- und Nordhessen (3 Einträge, dl-de/by-2-0) in `v1/regionalplan` eingebaut. Umweltindikatoren NRW (neue Kennung über die Mobilithek) wie am 19. Dezember zurückgestellt. Gewerbeflächen Ludwigslust-Parchim weiter Datenbankfehler, Baugrundstücke Wesel weiter ohne Antwort.
Lauf vom 23. Dezember 2026 (1.192.0): Bodenfunktionsbewertung Hessen 1:5.000 (BFD5L, Methode 242, HLNUG, CC BY 4.0) in `v1/boden` eingebaut, Feld `bodenfunktion` (der Eintrag hieß „BFD5L_M242“ und war vom Sucher als Bebauungsplan eingeordnet). Sport und Freizeit Krefeld zurückgestellt (404, POI wie am 21.12.). Windenergiebereiche NRW als schon eingebunden markiert. Gewerbeflächen Ludwigslust-Parchim weiter Datenbankfehler, Baugrundstücke Wesel jetzt 404.
Lauf vom 24. Dezember 2026 (1.193.0): Die sechs obersten Einträge (NRW: Sickerwasser, Erneuerbare-Energien-Standorte, Zwischenfrucht, Hydrogeologische Karten HÜK500, HK50, HK100) ließen sich nicht prüfen, weil die Rechner der Landesverwaltung NRW nicht antworteten (auch `v1/boden` NRW in der Produktion); offen gelassen. Eingebaut: zuständiges Wasserwirtschaftsamt Bayern in `v1/wasserrecht`. Zurückgestellt: Radzählnetz Hamburg (alle Datenströme „veraltet“, letzte Werte 1. März 2026), Denkmalpflege-Standorte Bayern (keine Zuständigkeitsflächen). Gewerbeflächen Ludwigslust-Parchim weiter Datenbankfehler, Wesel weiter 404.
Lauf vom 25. Dezember 2026 (1.197.1): Wächter wie am Vortag 21 Ausfälle in 145 Stichproben (Hamburg 8, Bremen 5, Nordrhein-Westfalen 4, Sachsen-Anhalt 3, Schleswig-Holstein 1), alle seit 24.12. Geprüft: Die Rechner geodienste.hamburg.de, geodienste.bremen.de, wms.nrw.de und wfs.nrw.de antworten weder der Produktion noch dieser Sitzung noch einem dritten Netz (dort 503), geoportal.hessen.de antwortet überall. Ob sie über die Feiertage abgeschaltet sind oder Zugriffe aus Rechenzentren sperren, ist von hier nicht zu entscheiden; ein Aufruf aus einem deutschen Hausanschluss würde es klären. Die sechs NRW-Einträge der Schlange bleiben offen (zweiter Versuch). Nichts eingebaut: Lärmschutzbereich Bayern war schon eingebunden, Waldfunktionenkarte Brandenburg und Grundwassermessstellen Hessen (nur Stammdaten, keine Wasserstände) zurückgestellt. Gewerbeflächen Ludwigslust-Parchim weiter Datenbankfehler, Wesel weiter 404.
Lauf vom 28. Dezember 2026 (1.197.3): Wächter 25 Ausfälle, 17 seit 24.12., neu Niedersachsen. Ursache gesucht (Regel „länger als drei Tage“): Die Messung läuft über Cloudflare-Standorte in den USA, und die betroffenen Länder sperren offenbar Zugriffe aus dem Ausland (auch `www.hamburg.de` und `www.land.nrw` sind von dort nicht erreichbar). Wächter und Abdeckung halten jetzt den Messort fest, die Abdeckung übernimmt bei neuen Fehlern den letzten guten Stand. Einzelheiten in `docs/analyse/agenten-2026-12.md`, Abschnitt 6. Aus der Warteschlange nichts bearbeitet: Die Behebung ging vor, und die obersten Einträge (NRW) sind aus demselben Grund nicht prüfbar.
Lauf vom 30. Dezember 2026 (1.198.0): Wächter 20 Ausfälle (Hamburg 8, Bremen 5, Nordrhein-Westfalen 4, Sachsen-Anhalt 2, Baden-Württemberg 1), Messort weiter USA; die Sperren bestehen fort, Niedersachsen antwortet wieder. Eingebaut: Erdwärme Sachsen in `v1/waerme` (Entzugsleistung für Erdwärmesonden, Geothermische Karte 1:50.000 des LfULG, dl-de/by-2-0). Zurückgestellt: Bauleitplanübersicht Bad Salzuflen (NRW ist landesweit eingebunden) und, nach dem dritten Versuch, die sechs NRW-Einträge (Sperre). Aus dem Wochenbericht: alle Abrufe fremder Dienste in `functions/api` haben jetzt eine Zeitgrenze von 15 Sekunden (`standort.js`, `live/strom`, `pegel`, `hochwasser`, `radar`, `gesundheit`, `v1/wetterrueckblick`).
Lauf vom 1. Januar 2027 (1.199.0): Wächter 21 Ausfälle, Messort USA, Sperren von Hamburg, Bremen und NRW unverändert seit 24.12. Sucher neu gelaufen (1.770 Einträge). Eingebaut: Regionalpläne Havelland-Fläming 3.0 und Uckermark-Barnim in `v1/regionalplan` (WMS, dl-de/by-2-0); die übrigen Brandenburger Regionen bleiben bei den Windgebieten. Zurückgestellt: drei Teilregionalpläne zu Grundfunktionalen Schwerpunkten. Der Teilplan Windenergie Havelland-Fläming bleibt offen (nächster Lauf). Standort-Check nachgemessen: 2,6 bis 3,6 s für neue Punkte; die 13 s vom 30.12. waren ein vorübergehend langsamer Bundesdienst.
