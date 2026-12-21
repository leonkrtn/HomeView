# Verboten

Diese Muster machen eine Seite beliebig. Man sieht sie auf tausend generierten Seiten, und sie
lassen HomeView wie eine Vorlage aussehen statt wie ein Werkzeug für Makler. Sie kommen nicht
auf die Seite, auch nicht „nur kurz“ oder „als Platzhalter“.

Jede Regel nennt, was stattdessen gilt. Was automatisch prüfbar ist, prüft
`tests/gestaltung.test.ts` (läuft mit `npm test`). Der Rest ist Augenmaß: Bei jeder neuen Seite
oder jedem neuen Block diese Liste einmal durchgehen.

## Flächen und Formen

1. **Keine rund hinterlegten Info-Blöcke.** Merkmale, Ausstattung, Stichworte, Kennzahlen kommen
   nicht in graue oder farbige Pillen, Chips, Badges oder Kacheln.
   Stattdessen: Text in Zeilen, getrennt durch eine dünne Linie oder ein „·“.
2. **Keine Karten-Raster für Aufzählungen.** Drei gleich große, grau hinterlegte, abgerundete
   Kästen nebeneinander („Vorteil 1, 2, 3“) sind verboten.
   Stattdessen: Spalten mit einer Linie oben, Überschrift, Text. Ohne Hintergrund.
3. **Keine Zahlen in Kreisen** und keine großen Ziffern als Schmuck vor Abschnitten.
4. **Kein dunkler, abgerundeter Kasten als Abschluss („Jetzt starten“-Block).**
   Stattdessen: ein Abschnitt wie jeder andere, mit Linie oben und einem Knopf.
5. **Runde, gefüllte Flächen nur für:** Knöpfe, Bilder und Elemente, die über dem Video schweben
   (Raumkarte, Raumleiste, Abschluss, Makler-Logo, Ladehinweis) sowie Dialoge. Sonst nichts.
   Neue Ausnahmen kommen erst in diese Liste und in den Test, dann in den Code.

   **Ausnahme: Konto und Verwaltung** (alles hinter der Anmeldung, im Rahmen `.app`). Dort ist
   die Seite ein Werkzeug, kein Schaufenster: Inhalte stehen in weißen Boxen mit leichter
   Rundung (8 bis 10 px) und feinem Rand auf hellgrauem Grund, statt von losen Linien getrennt
   zu werden. Tabellen, Kennzahlen, Formularabschnitte und Meldungen sind je eine Box. Auch dort
   bleiben verboten: Pillen und Chips für Stichworte, farbige Kacheln, Schatten, Verläufe und
   mehr als eine Box in einer Box in einer Box.
6. **Keine Schatten auf Elementen, die auf weißem Grund liegen.** Schatten nur, wo etwas über
   dem Video oder über einer Abdunklung schwebt.
7. **Keine Rahmen um Rahmen.** Kein Kasten in einem Kasten in einem Kasten.

## Farbe und Effekte

8. **Keine Verläufe.** Kein `linear-gradient`, `radial-gradient`, `conic-gradient`, auch nicht
   „ganz dezent“ im Hintergrund oder als Textfarbe.
9. **Kein Glas-Effekt als Stil.** `backdrop-filter` nur dort, wo Text über bewegtem Video
   lesbar bleiben muss (Raumleiste) oder für die durchscheinende Kopfzeile. Nicht für Karten.
10. **Kein Leuchten.** Keine farbigen Schatten, kein Glow, kein `text-shadow`.
11. **Eine Akzentfarbe.** Die Farbe des Maklers. Keine zweite Schmuckfarbe, kein Lila-Blau.

## Schrift

12. **Eine Schrift.** Schibsted Grotesk. Keine zweite für Überschriften.
13. **Keine Zeile über Überschriften („Eyebrow“)** wie „FEATURES“, „UNSER ANGEBOT“,
    „SO FUNKTIONIERT’S“ in Versalien und Farbe über dem eigentlichen Titel.
14. **Keine Versalien mit Sperrung** als Schmuck. Kleine Beschriftungen in normaler Schreibweise.
15. **Kein `tabular-nums` bei Schibsted:** setzt die Tausenderpunkte weit auseinander
    („1 . 180 €“). `lining-nums` reicht.

## Symbole und Bilder

16. **Keine Emojis**, nirgends: nicht im Text, nicht als Symbol, nicht im Titel.
17. **Kein Symbol über jeder Überschrift.** Kein Blitz, kein Häkchen, keine Rakete, kein Schild
    über „Schnell“, „Sicher“, „Einfach“.
18. **Keine Häkchen-Listen.** Aufzählungen sind schlichte Zeilen mit Linie.
19. **Keine Illustrationen, keine 3D-Grafiken, keine Fantasie-Screens.** Es werden echte
    Bilder aus echten Rundgängen gezeigt.

    **Ausnahme: das 3D-Modell der Wohnung selbst.** Ein Modell, das aus dem Video genau dieser
    Wohnung nachgebaut ist, zeigt das Objekt wie ein Grundriss, nur räumlich. Es darf den
    Rundgang ersetzen (Flug durch das Modell) und ist als Nachbau gekennzeichnet („Maße
    geschätzt“). Nie als Schmuck, nie ein Modell einer anderen oder erfundenen Wohnung.

## Bewegung

20. **Nichts schwebt beim Darüberfahren hoch** (`translateY` plus größerer Schatten bei
    `:hover`). Ein Farbwechsel reicht.
21. **Keine Einblend-Animationen beim Scrollen** für normalen Text (von unten hereinrutschen,
    aufblenden). Bewegung gehört dem Rundgang.
22. **Keine Zähler, die hochlaufen**, keine tippende Schrift, keine Laufbänder mit Logos.

## Text

23. **Keine Werbefloskeln:** nahtlos, revolutionär, innovativ, einzigartig, mühelos, immersiv,
    Erlebnis, im Handumdrehen, auf das nächste Level, Game-Changer, „Entdecken Sie …“,
    „Mehr erfahren“, „Tauchen Sie ein“. Englisch genauso: seamless, unlock, elevate, effortless.
24. **Kein Geviertstrich (—) im Text.** Satz umbauen, Komma, Doppelpunkt oder Punkt setzen.
25. **Keine Dreier-Ketten aus Adjektiven** („schnell, einfach und sicher“). Ein konkreter Satz,
    was passiert, schlägt drei Eigenschaften.
26. **Keine Ausrufezeichen** in Überschriften, Knöpfen und Fließtext.
27. **Keine erfundenen Belege:** keine Kundenstimmen, Sternebewertungen, Logos von Kunden oder
    Prozentzahlen („+40 % Anfragen“), die es nicht gibt. Beispielobjekte sind als erfunden
    gekennzeichnet.
28. **Knöpfe sagen, was passiert:** „Rundgang starten“, „E-Mail schreiben“. Nicht „Los geht’s“,
    „Jetzt starten“, „Mehr“.

## Aufbau

29. **Nicht alles mittig.** Text steht linksbündig. Mittig nur einzelne kurze Zeilen.
30. **Kein Abschnitt ohne Aufgabe.** Jeder Block beantwortet eine Frage des Maklers oder des
    Interessenten. Füllabschnitte („Warum wir?“, „Unsere Werte“) fliegen raus.
31. **Keine FAQ-Ziehharmonika** als Seitenfüller.
32. **Keine Ablauf-Abschnitte „In drei Schritten zu …“**, egal wie gestaltet: nummerierte
    Schritte „1 Video drehen, 2 … bekommen, 3 Link teilen“ sind das bekannteste Füllmuster
    überhaupt. Wie die Zusammenarbeit läuft, steht in einem Satz dort, wo es gebraucht wird
    (zum Beispiel beim Kontakt), oder gar nicht.
33. **Keine Leistungs-Checklisten** („Was in jedem Paket steckt“, „Alles inklusive“). Was ein
    Rundgang kann, zeigen die Beispiele.
