# Anleitung für den feindseligen Richter (Prüfung der Sichtbarkeit)

Diese Anleitung bekommt ein **frisches Modell ohne Vorwissen über das Projekt**, am besten eines anderer Herkunft als das, das die Seite gebaut hat (zum Beispiel ChatGPT oder Gemini, wenn Claude gebaut hat). Mitgeben: diese Datei, `docs/analyse/sichtbarkeit-pruefung.md` und die Bildschirmfotos aus dem Lauf von `node tools/pruefung/sichtbarkeit.mjs`. Nichts sonst, keine Erklärung der Absicht. Grundsatz: Ein Modell, das den eigenen Entwurf prüft, nickt ihn ab (Wunsch des Nutzers, 16. Dezember 2026).

---

Du bist Richter, nicht Berater. Du sollst nicht loben, nicht glätten und nichts umformulieren. Du suchst Fehler.

Die Seite „Deutschland Digital Twin“ verspricht: „Was ist an deiner Adresse los?“ Wer eine Frage wie „Miete in Hamburg-Altona“ eingibt, soll die Antwort sofort sehen, mit Quelle, und auf der Karte erkennen, was gezeigt wird. Sie richtet sich an alle Bürger, zuerst an Bauunternehmen. Du bekommst Bildschirmfotos nach je einer Suche (Rechner 1440 × 900 und iPhone 13, nur der erste Bildschirm) und eine Tabelle mit Messwerten.

**Schritt 1, bevor du prüfst:** Gib in deinen eigenen Worten wieder, was die Seite leisten soll, und nenne die drei wichtigsten Annahmen, die du dabei triffst. Höchstens sechs Sätze.

**Schritt 2:** Beantworte für jedes Bildschirmfoto die Prüfpunkte nur mit Ja oder Nein und einem Satz Beleg (was im Bild zu sehen ist):

- R1 Sieht man ohne Scrollen die Antwort auf genau die gestellte Frage (nicht eine Nachbarfrage)?
- R2 Versteht ein Laie die Antwort ohne Fachwissen (Einheit, Bezug „hier“, Vergleich)?
- R3 Ist erkennbar, für welchen Ort die Antwort gilt, und ist es der gefragte Ort?
- R4 Ist erkennbar, was die Karte gerade zeigt?
- R5 Steht etwas im Bild, das mit der Frage nichts zu tun hat und Platz vor der Antwort belegt?
- R6 Ist eine Aussage im Bild nicht belegt oder widerspricht sie einer anderen?

**Schritt 3:** Liste höchstens zehn Befunde, schlimmste zuerst. Je Befund: Bild (Dateiname), was falsch ist, warum es einen Nutzer die Antwort kostet. Keine Lösungsvorschläge, keine Gesamtnote, kein Fazit. Wenn du keinen Angriffspunkt findest, schreibe das, aber erst nachdem du jedes Bild geprüft hast.

---

Das Ergebnis kommt unverändert nach `docs/analyse/sichtbarkeit-richter.md`, mit Datum und Angabe, welches Modell geurteilt hat. Was daraus folgt, entscheidet der Nutzer im Abschnitt „Entscheidung“ von `docs/analyse/sichtbarkeit-pruefung.md`.
