# Quellen mit Anmeldung (18. Dezember 2026)

Anlass: Der Nutzer schreibt am 18. Dezember 2026: „Also eine Anmeldung ist grundsätzlich kein Problem. Recherchiere welche Daten eine Anmeldung benötigen und wo. Dann melde ich mich da an.“

Damit gilt: Eine Anmeldung schließt eine Quelle nicht mehr aus. Anmelden muss sich der Nutzer selbst, die KI legt keine Konten an.

Die Lizenz der Daten muss die Anzeige auf einer öffentlichen Seite trotzdem erlauben. Schlüssel gehören nur in Geheimnisse bei Cloudflare (Pages, Einstellungen, Variablen und Geheimnisse) oder bei GitHub (Actions-Secrets für die Aufbereitung), nie in den Code und nie in den Browser.

Methode: Seiten der Anbieter gelesen, ohne Anmeldung und ohne Kontaktdaten. Die Marken:

- **[geprüft]**: selbst gelesen.
- **[Suche]**: nur aus Suchergebnissen.
- **[unklar]**: offen geblieben.

Die Quellen, die das Repo früher wegen einer Anmeldung zurückgestellt hatte, stehen in:

- `luecken-2026-12.md` (Tankerkönig, DB StaDa/FaSta, WasserBLIcK, Grundwasser Sachsen-Anhalt)
- `bauprojekte.md` (Mobilithek)
- `quellen.md` (GENESIS, Mobilithek, Marktstammdatenregister)
- `neue-daten-2026-12.md` (PVOG)

## Empfehlung: hier anmelden (Rangfolge nach Nutzen und Aufwand)

| Nr. | Wo anmelden | Was es bringt | Lizenz | Aufwand nach der Anmeldung |
|---|---|---|---|---|
| 1 | **DB API Marketplace**, `developers.deutschebahn.com` (Konto, kostenlos, Plan „Free4All“; je API abonnieren: FaSta, StaDa, RIS::Stations) | Aufzüge und Rolltreppen am nächsten Bahnhof gestört oder in Betrieb; Ausstattung des Bahnhofs (stufenfrei, WC, Parkplätze) | CC BY 4.0 [geprüft] | klein: Client-ID und Schlüssel als Geheimnis bei Cloudflare, Abfrage je Punkt mit Tagescache; RIS::Stations im Testzugang 1.000 Abrufe am Tag |
| 2 | **Regionalstatistik**, `www.regionalstatistik.de` (Menü „Registrierung“, kostenlos); dazu **GENESIS-Online** von Destatis | Tabellen, an denen der Gastzugang scheitert (Code 15): Baugenehmigungen, Baufertigstellungen, Wohnungsbestand, Einwohner als Zeitreihe je Gemeinde | dl-de/by-2-0 [geprüft] | klein: Token als GitHub-Secret, Abruf in der Aufbereitung (nicht live), parallele Anfragen begrenzt |
| 3 | **Atmosphere Data Store** (CAMS), `ads.atmosphere.copernicus.eu`, und **Climate Data Store** (ERA5), `cds.climate.copernicus.eu` (ein ECMWF-Konto für beide, Lizenz je Datensatz annehmen) | Vorhersage der Luftqualität für die nächsten Tage (Feinstaub, NO₂, Ozon, 10 km), Klimakennzahlen wie Hitzetage und Frosttage je Ort | „CC-BY licence“ (ohne Versionsangabe) [geprüft] | mittel: nur Download über eine Warteschlange, Aufbereitung in GitHub Actions, Raster in `public/data/` |
| 4 | **Copernicus Data Space Ecosystem**, `dataspace.copernicus.eu` (Konto mit E-Mail, kostenlos) | Aktuelles Satellitenbild (Sentinel-2, alle paar Tage) statt Mosaik 2021; Grünanteil (NDVI) und Veränderung am Grundstück | Copernicus Legal Notice: Verbreitung und Bearbeitung erlaubt, Vermerk „Copernicus Sentinel data [Jahr]“ [geprüft] | mittel: 10.000 Rechen-Einheiten im Monat und 300 Anfragen je Minute reichen nicht für Live-Kacheln aller Besucher; Kacheln vorab in der Aufbereitung rechnen und ablegen |
| 5 | **Mobilithek**, `mobilithek.info` (Konto für eine **Organisation**, Maschinenzertifikat, je Angebot Abonnement, teils Freischaltung durch den Anbieter) | Baustellen und Sperrungen der Länder, die nur über die Mobilithek kommen (NRW, NI, TH, SH, HE, MV, BB, RP, SL, ST, BY) | je Angebot verschieden: teils offen (dl-de, CC BY), Autobahn GmbH „eingeschränkt, kostenfrei“ ohne Lizenztext [geprüft] | mittel bis groß: DATEX II, Abruf mit Zertifikat in GitHub Actions; jedes Angebot einzeln auf Lizenz prüfen |

## Weitere Quellen mit Anmeldung

| Quelle | Anmeldung | Lizenz, Anzeige | Urteil |
|---|---|---|---|
| NASA Earthdata / USGS (Landsat, HLS) | Earthdata Login, kostenlos [Suche] | „openly available without restriction“ [Suche] | neben Sentinel wenig Zusatznutzen (30 m) |
| ENTSO-E Transparency Platform | Konto, dann Mail an den Betreiber wegen API-Zugang [Suche] | frei nur, was auf der Liste „Data Available for Free Re-use“ steht [Suche] | Strommix für ganz Deutschland, nicht je Adresse; niedrige Priorität |
| OpenSky Network | Konto, OAuth2 [geprüft] | nur gemeinnützige Forschung und Lehre [Suche] | allenfalls Klasse „nur nicht kommerziell“; Wortlaut vorher selbst lesen |
| Mapillary | Anwendung registrieren, client_id [geprüft] | CC BY-SA 4.0, Logo und Link Pflicht [geprüft] | Straßenfoto an der Adresse; CC BY-SA mit Version ist nach den Regeln nicht ausgeschlossen, Weitergabe unter gleicher Lizenz beachten |
| Tankerkönig | E-Mail; **Registrierung derzeit ausgesetzt** [geprüft] | CC BY 4.0 [geprüft] | sobald Anmeldung wieder möglich: Spritpreise in der Nähe (höchstens 25 km, kein Massenabruf, Schlüssel geheim) |

## Trotz Anmeldung nicht nutzbar

- **Bayern, Flurstücke (ALKIS-WMS mit Kennung):** kostenpflichtig, laut Gebührenordnung 1,80 € je Flurstück; die Nutzungsbedingungen schränken die Veröffentlichung des Flurstückskennzeichens ein. [Suche]
- **BORIS-Bayern:** Auszug gegen Gebühr je Gutachterausschuss. [Suche]
- **Bodenrichtwerte Baden-Württemberg (LGL-WMS mit Anmeldung):** gewerbliche Nutzung laut Drittseite ausgeschlossen; käme nur in die Klasse „nur nicht kommerziell“, und auch das erst, wenn der Wortlaut selbst geprüft ist. [Suche]
- **Rheinland-Pfalz, Premiumdienst Bodenrichtwerte:** kostenpflichtig, Bestellung beim LVermGeo. [Suche] Der Basiswert ist schon eingebaut.
- **Autobahn GmbH über die Mobilithek:** eingeschränkte Nutzung ohne Lizenztext, Freischaltung durch den Anbieter. [geprüft] Die Autobahn-Baustellen der BASt sind ohne Anmeldung schon offen.
- **Jobsuche der Bundesagentur für Arbeit:** braucht keine Anmeldung (feste, öffentliche Client-ID), hat aber keine Lizenz und ist keine offizielle Schnittstelle. [geprüft]

## Anmeldung gar nicht nötig

- **Zuständigkeitsfinder (PVOG):** Laut Produktportal ist die Client-ID für den Suchdienst freiwillig. [geprüft] Damit fällt das alte Urteil „nur mit API-Schlüssel“ in `neue-daten-2026-12.md`. Die Lizenz ist noch zu klären. [unklar]
- **Marktstammdatenregister:** Der Gesamtexport liegt ohne Anmeldung vor (dl-de/by-2-0). Nur der SOAP-Dienst braucht ein Konto. [geprüft]
- **WasserBLIcK:** Die Anmeldung gilt nur für Behörden; die Wasserkörpersteckbriefe sind öffentlich. Die LAWA empfiehlt CC BY 4.0. [geprüft]
- **Copernicus Land (CLMS):** „full, open and free“, Quelle nennen. Ob der Download ein Konto braucht, ist offen. [unklar]

## Ungeklärt

- **Grundwasser-Flurabstand Sachsen-Anhalt:** Das Repo notiert „nur mit Anmeldung“. Weder ein Dienst noch eine Anmeldeseite wurde gefunden. [unklar]

## Was nach einer Anmeldung zu tun ist

1. Der Nutzer legt den Schlüssel als Geheimnis an. Für Abfragen je Punkt geht er zu Cloudflare Pages, Projekt, Einstellungen, Variablen und Geheimnisse. Für die Aufbereitung geht er zu GitHub, Repository, Settings, Secrets.
2. Der Nutzer nennt der KI den Namen des Geheimnisses, nicht den Wert.
3. Die KI baut die Abfrage so, dass sie ohne Geheimnis `eingerichtet: false` meldet, wie bei `v1/wuensche`. Danach trägt sie die Quelle in `quellen.html` ein, mit dem Hinweis, dass der Abruf eine Anmeldung braucht.

## Stand der Einrichtung (18. Dezember 2026, 1.171.0)

- **DB API Marketplace (FaSta):** eingebaut als `v1/aufzuege` (`lib/aufzuege.js`) und als Abschnitt „Aufzüge am Bahnhof“ in der Ortsauskunft; der Abschnitt erscheint erst mit Zugang. Einrichtung durch den Nutzer: im Marketplace eine Anwendung anlegen, FaSta im Plan „Free4All“ abonnieren, dann bei Cloudflare Pages (Projekt, Einstellungen, Variablen und Geheimnisse, Produktion) zwei Geheimnisse anlegen: `DB_CLIENT_ID` (Client-ID) und `DB_API_KEY` (Client Secret bzw. API-Key). Wirkt nach dem nächsten Deploy. Schnittstelle laut Spezifikation: `https://apis.deutschebahn.com/db-api-marketplace/apis/fasta/v2`, `/facilities?area=W,S,O,N`, `/stations/{nummer}`, Kopfzeilen `DB-Client-ID` und `DB-Api-Key`.
- **Regionalstatistik:** Der Nutzer hat sich am 18. Dezember 2026 registriert. Einrichtung: bei GitHub (Repository, Settings, Secrets and variables, Actions) `REGIO_USER` (Kennung) und `REGIO_PASS` (Passwort) anlegen. Stufe 1, `tools/regionalstatistik/build.py`, läuft montags im Daten-Workflow (oder von Hand über „Run workflow“) und schreibt `public/data/regionalstatistik/katalog.json` mit Tabellenliste (Bautätigkeit, Wohnungen) und Proben der Tabellen 31111-01-02, 31121-01-02, 31231-02-01 je Kreis und Gemeinde. Danach baut die KI daraus die Aufbereitung (Baugenehmigungen, Fertigstellungen, Wohnungsbestand je Gemeinde als Zeitreihe).
