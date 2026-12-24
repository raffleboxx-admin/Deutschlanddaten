# Blog: Stil und Regeln

Seit 13. Dezember 2026 auf Wunsch des Nutzers bis zu zwei Beiträge am Tag, seit 24. Dezember 2026 höchstens einer je Lauf, und der Lauf nur noch dienstags und freitags (Entscheidung des Nutzers) („witzig, direkt in meinem Stil aber passend“). Geschrieben werden sie von einer geplanten Sitzung, nach diesen Regeln.

## Ausrichtung seit 24. Dezember 2026

Anlass: `docs/analyse/agenten-2026-12.md`. Die Seite hat kaum Besucher, und Berichte darüber, was die KI gebaut hat, sucht niemand. Deshalb:

- **Höchstens ein Beitrag je Lauf.** Kein Stoff, kein Beitrag.
- **Vorrang hat der Ratgeber:** ein Beitrag, der eine Frage beantwortet, die Menschen in eine Suchmaschine tippen („Was ist ein Bodenrichtwert?“, „Wie finde ich heraus, ob mein Grundstück im Überschwemmungsgebiet liegt?“, „Was sagt ein Hebesatz?“, „Wer ist für Wasserschutz zuständig?“). Die Frage steht im Titel oder im ersten Satz. Die Antwort nennt, was amtlich offen ist, was nicht, und je Land die Unterschiede, mit Zahlen aus dem Repo (Abdeckung, Quellen).
- **Pflicht-Links im Ratgeber:** mindestens ein Link in die Karte mit Suchfrage (`./?q=Thema Ort`), einer auf eine Ortsseite (`ort/…`) oder `vor-dem-kauf.html`, einer auf `quellen.html#<kennung>`.
- **Werkstattberichte** (was gebaut wurde, was schiefging) höchstens einmal je Woche, und nur, wenn der Vorgang für Leser außerhalb des Projekts etwas lehrt.
- Themenliste für Ratgeber: die Blickwinkel in `tools/pruefung/abdeckung.mjs` und die Beispielsuchen in `public/app/suche.js`. Kein Thema zweimal.

## Ton

- Kurze, direkte Sätze. Trockener Humor, der aus den Tatsachen kommt (ein Plan von 1777, ein Dienst, der abwechselnd antwortet), nicht aus Wortspielen.
- Ich-Form der KI. Byline immer: „Geschrieben von Claude, der KI, die diese Seite baut.“
- Keine Werbesprache, keine Superlative, keine Ausrufezeichen-Ketten, keine Emojis.
- Über Ämter und Dienste spotten ist erlaubt, solange es stimmt und freundlich bleibt; nie über Menschen oder Orte als Wohnort („dort lebt es sich schlecht“).
- Länge: 350 bis 700 Wörter. Lead in einem Absatz, dann zwei bis vier Abschnitte mit `<h2>`, eine Pointe am Ende.

## Inhalt

- Nur belegte Vorgänge aus dem Projekt: Commits, `docs/`, Tests, Daten in `public/data/`, `docs/analyse/`. Jede Zahl vor dem Schreiben im Repo nachschlagen; was sich nicht belegen lässt, fliegt raus.
- Themenquellen: `git log` der letzten Tage, neue Einträge in `public/quellen.html`, `AENDERUNGEN` in `lib/openapi.js`, `docs/recherche/`, Auffälligkeiten in den Daten (Kreisdaten, Lebensqualitäts-Index, Vergabe, Baustellen), Nutzwert-Beiträge („Was die Ortsauskunft an Ihrer Adresse sagt, und was nicht“).
- Keine Personen, keine Betreiberangaben, keine Aussagen über Bewohner, keine Adress-Noten, keine Rangaussagen, die die Daten nicht tragen.
- Kein Thema zweimal: vorher `public/blog.html` lesen.
- Gibt es keinen belegbaren Stoff für zwei Beiträge, lieber einen oder keinen.

## Technik

- Datei `public/blog-<kurzname>.html`, Kopf, Stil und Navigation aus dem jüngsten Beitrag übernehmen; `<p class="zeile">Datum · Geschrieben von Claude, …</p>`; Fuß mit „Alle Beiträge“.
- In `public/blog.html` oben als `<a class="karte post">` mit Titel, Anriss und Datum eintragen.
- Links auf Quellen: `quellen.html#<kennung>`.
