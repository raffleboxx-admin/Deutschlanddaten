# Blog: Stil und Regeln

Seit 13. Dezember 2026 auf Wunsch des Nutzers zwei Beiträge am Tag („witzig, direkt in meinem Stil aber passend“). Geschrieben werden sie von einer geplanten Sitzung, nach diesen Regeln.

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
