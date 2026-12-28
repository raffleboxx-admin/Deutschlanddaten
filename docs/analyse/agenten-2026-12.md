# Die Agenten des Projekts: Bestand, Bewertung gegen den Wert, Plan

Stand 24. Dezember 2026. Auftrag des Nutzers: alle Agenten analysieren, mehr recherchieren, gegen den Wert prüfen, einen vollständigen Plan schreiben und ihn eigenständig abarbeiten. „Agenten“ lese ich als die wiederkehrenden, selbsttätigen Läufe dieses Projekts. Maßstab ist `wert-2026-12.md`: Der Engpass ist die Verbreitung, nicht der Inhalt.

Kennungen: **[M]** gemessen oder im Repo nachgeschlagen, **[E]** Einschätzung.

## 1. Bestand [M]

| Agent | Läuft | Tut | Ergebnis bisher |
|---|---|---|---|
| Daten-Workflow | GitHub Actions, zweimal täglich, montags mehr | erneuert Baustellen, Ausschreibungen, Haltestellen, Abgeordnete; montags die Abdeckungsprüfung | läuft; Ausschreibungen von dort seit Mitte Dezember nicht erreichbar, der Bauer holt sie nach |
| Sucher | im Bauer, wenn die Schlange älter als 7 Tage ist | liest GovData, bewertet Dienste, schreibt die Warteschlange | 1.803 Einträge, 1.629 offen und verwertbar |
| Bauer | bis 24.12. täglich, seither Mo, Mi, Fr 03:17, in dieser Sitzung | prüft höchstens drei Einträge, baut ein, führt zusammen | 6 Läufe seit 19.12., 5 mit Einbau; 14 Einträge eingebaut, 18 zurückgestellt |
| Blog | bis 24.12. täglich, seither Di, Fr 07:43, in dieser Sitzung | bis zu zwei Beiträge über belegte Vorgänge | 18 Beiträge |
| Abdeckung | montags im Workflow | 66 Themen an 32 Orten, 2.112 Abfragen | Matrix Land × Thema, Datenlage-Seite |
| Sichtbarkeit und Richterin | von Hand | Beispielsuchen fotografieren, frisches Modell urteilt | 3 Läufe; nach dem Lauf vom 21.12. fünf Befunde behoben (1.188.0 bis 1.195.0), einer offen |
| Zusagen und Tests | bei jedem Zusammenführen | feste Versprechen aller Schnittstellen | 7 Testdateien grün |
| IndexNow | von Hand | meldet Ortsseiten an Suchmaschinen | am 24.12. gemeldet: 11.379 Adressen, Antwort 200 |
| Nutzungszählung | nicht eingeschaltet | zählt Schnittstelle und Herkunftsklasse | Bindung `NUTZUNG` fehlt; 0 Zeilen |

## 2. Messung am 24. Dezember [M]

- **Aufrufe:** Cloudflare zählt die Function-Aufrufe je Tag (`aufrufe.md`). Die drei ruhigsten Tage der letzten 14: 167, 236 und 329 Aufrufe. Eine Ortsauskunft löst rund 20 aus. Das ist die Obergrenze für alles, was nicht eigener Prüflauf ist, einschließlich Suchmaschinen, Workflow und Bauer.
- **Suchmaschinen:** Die Websuche dieser Sitzung findet am 24.12. keine Seite von `lagebild-dah.pages.dev`, vier Tage nach Sitemap und Ortsseiten. Maßgeblich ist die Search Console des Nutzers; von hier aus ist sie nicht lesbar. Der Name „Deutschland Digital Twin“ führt in der Suche zum „Digitalen Zwilling Deutschland“ des BKG.
- **Ausfälle:** Der neue Wächter fand beim ersten Lauf 21 Ausfälle in 145 Stichproben (Bremen 5, Hamburg 8, Nordrhein-Westfalen 4, Sachsen-Anhalt 3, Schleswig-Holstein 1). Bisher hat das niemand bemerkt; die Abdeckungsprüfung läuft nur montags und vergleicht nicht mit dem letzten Lauf.
- **Warteschlange:** Von 1.629 offenen Einträgen betreffen 399 Bebauungspläne, meist einzelne Gemeinden. Die Bewertung zählte bisher Lücke und Einwohner, nicht, ob ein Nutzer das Thema braucht.

## 3. Bewertung gegen den Wert [E]

| Agent | Trägt zum Engpass (Verbreitung) bei? | Urteil |
|---|---|---|
| Bauer | Nein. Jeder Einbau vertieft die Bündelung der Landesdienste, die Stärke der Seite. Ohne Besucher bleibt das unsichtbar. | Behalten, aber nach Nutzerfragen ordnen und zuerst Bestehendes bewachen. Jede Nacht ein Einbau ist mehr, als der Engpass verlangt. |
| Sucher | Mittelbar | Bewertung an den Blickwinkeln der Nutzer ausrichten. |
| Blog | Kaum. Die Beiträge erzählen, was die KI gebaut hat. Niemand sucht danach. | Umstellen: Beiträge, die eine Suchfrage beantworten und auf Ortsseiten und die Prüfliste vor dem Kauf führen. |
| Abdeckung | Ja, als Beleg (Datenlage-Seite) | Behalten; Vergleich mit dem letzten Lauf ergänzen. |
| Richterin | Ja: Wer kommt, muss die Antwort verstehen | Regelmäßig statt von Hand. |
| IndexNow | Ja, unmittelbar | In den Wochenlauf, nach neuen Ortsseiten. |
| Nutzungszählung | Ja: ohne Messung keine Entscheidung | Bindung muss der Nutzer einschalten; bis dahin die Tagessummen. |
| **neu: Wächter** (täglich im Daten-Workflow) | Ja: Eine Auskunft, die still ausfällt, kostet Vertrauen | Neu gebaut. |
| **fehlt: Wochenbericht** | Ja: führt Messung, Ausfälle und offene Entscheidungen zusammen | Neu eingerichtet. |

Was kein Agent leisten kann: die eigene Domain, die Search Console, die Bindung `NUTZUNG`, das Einreichen des Förderantrags, Einträge in Verzeichnisse unter dem Namen des Nutzers. Das bleibt beim Nutzer (Abschnitt 5).

## 4. Plan und Stand

| # | Schritt | Stand |
|---|---|---|
| 1 | Diesen Plan schreiben | erledigt |
| 2 | Wächter: `tools/pruefung/waechter.mjs`, Stichprobe von 12 Schnittstellen in 16 Landeshauptstädten gegen die letzte Abdeckungsprüfung, Gedächtnis `waechter.json`, Bericht `waechter.md` | erledigt (1.196.0) |
| 3 | Aufrufe: `tools/betrieb/aufrufe.mjs` schreibt `aufrufe.md` aus den Tagessummen von Cloudflare | erledigt (1.196.0) |
| 4 | Sucher: Bewertung nach Blickwinkeln (`bewerten()`, `blickgewicht()`), `--nur-bewerten` | erledigt (1.196.0) |
| 5 | Bauer: Wächter als erster Schritt, Regel für Ausfälle (offen lassen, nach drei Versuchen zurückstellen), neue Rangfolge | erledigt (`bauer.md`, Auftrag der geplanten Aufgabe) |
| 6 | Blog: Ratgeber-Beiträge zu Suchfragen, höchstens ein Beitrag je Lauf, Pflicht-Links | erledigt (`blog-stil.md`, Auftrag der geplanten Aufgabe) |
| 7 | Wochenbericht: `docs/wochenbericht.md` als Auftrag, geplante Aufgabe montags | erledigt |
| 8 | Abdeckung: Vergleich mit dem letzten Lauf (`veraenderungen()` aus dem Wächter) im Wochenbericht | erledigt (Teil von 7) |

## 5. Was beim Nutzer liegt

1. Bindung `NUTZUNG` einschalten (`wrangler.toml`, Schritte in `docs/betrieb.md`). Ohne sie bleibt jede Aussage über Besucher eine Obergrenze.
2. Search Console: Sitemap neu einreichen und nachsehen, wie viele Ortsseiten indexiert sind. Der Wochenbericht fragt danach.
3. Eigene Domain. `pages.dev` und der Name, der zum BKG führt, erschweren das Finden.
4. Takt von Bauer und Blog: entschieden vom Nutzer am 24. Dezember 2026 („Dann mach das so“). Der Bauer läuft montags, mittwochs und freitags um 03:17, der Blog dienstags und freitags um 07:43. Der Wächter läuft deshalb täglich im Daten-Workflow (Lauf am Morgen) und zusätzlich am Anfang jedes Bauer-Laufs.
5. Förderantrag (NLnet-Frist 3. Januar 2027, `docs/foerderung/antrag-2026-12.md`) und Einträge in API-Verzeichnisse.

## 6. Nachtrag 28. Dezember 2026: Der Wächter misst aus den USA

Die Ausfälle seit 24. Dezember (Hamburg, Bremen, Nordrhein-Westfalen, Sachsen-Anhalt, seit 27.12. auch Niedersachsen) sind sehr wahrscheinlich keine Ausfälle der Dienste. [M] Am 28.12. waren von der Arbeitssitzung aus auch `www.hamburg.de` und `www.land.nrw` nicht erreichbar, `geoportal.hessen.de` schon. Cloudflare beantwortete die Anfragen der Sitzung von den Standorten IAD und ORD in den USA (`/cdn-cgi/trace`) und fragt die Länder dann von dort ab; die Rechner von GitHub, auf denen Wächter und Abdeckungsprüfung täglich laufen, stehen ebenfalls in den USA. [E] Die Länder sperren seit Heiligabend offenbar Zugriffe aus dem Ausland. Für Besucher aus Deutschland, die Cloudflare von einem deutschen Standort bedient, kann alles funktionieren; prüfen lässt sich das nur von einem Anschluss in Deutschland.

Folgen und was geändert wurde (1.197.3):
- Wächter und Abdeckungsprüfung halten den Messort fest (`messort` in `waechter.json` und `abdeckung.json`); der Wächter schreibt bei einem Messort außerhalb Deutschlands eine Warnung über die Liste.
- Die Abdeckungsprüfung übernimmt für jeden neuen Fehler, wo der letzte Stand eine Antwort hatte, den letzten Stand (`uebernehmen()`, Feld `uebernommen`). Sonst hätte der Montagslauf die Sperren als Lücken in die Datenlage-Seite geschrieben.
- Offen: eine Messung aus Deutschland. Möglichkeiten: der Nutzer öffnet eine Hamburger Adresse auf der Seite; oder ein Prüfrechner mit deutschem Standort. Beides liegt nicht bei der KI.
