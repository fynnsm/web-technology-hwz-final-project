# Projektdokumentation Scrum Poker

Leistungsnachweis «Web Technology» (HWZ). Anforderungen: `requirments/requirements.md`.

**Stand: 22.12.2026.** Diese Dokumentation ist noch nicht vollständig. Sie hält die Arbeit vom 20. bis 22.12.2026 fest. Was laut Requirements noch fehlt, steht in Abschnitt 6.

## 1. Pokertisch: Teilnehmerliste pro Session (20.12.2026)

Vorher zeigte der Tisch fest eingetragene Beispielpersonen. Seit diesem Schritt kommen alle Angaben vom Server.

### Session laden und nachladen (Polling)

- `getSession` in `src/api/sessions.ts` lädt den Zustand einer Session.
- `Table.tsx` lädt die Session beim Betreten und danach alle 2 Sekunden neu (`POLL_INTERVAL_MS`). So erscheinen neue Teilnehmende und Stimmen ohne Reload.
- Das Intervall wird in der Cleanup-Funktion des `useEffect` mit `clearInterval` aufgeräumt.
- Eine `ignore`-Variable verwirft Antworten, die erst nach dem Verlassen des Tischs eintreffen.

### Lade- und Fehlerzustände am Tisch

| Situation                                | Verhalten                                                                       |
| ---------------------------------------- | ------------------------------------------------------------------------------- |
| Session noch nie geladen                 | `session` ist `null`, Anzeige «Tisch wird geladen …» bzw. «Lädt …»              |
| Server antwortet mit 404                 | `SessionNotFoundError`, Fehlerseite «Session nicht gefunden» mit Link nach Home |
| Beitreten schlägt fehl                   | dieselbe Fehlerseite                                                            |
| anderer Fehler (z. B. Netzwerk kurz weg) | letzter Stand bleibt stehen, der nächste Poll versucht es wieder                |
| kein Name im Browser-Storage             | Weiterleitung auf `/` zur Namenseingabe                                         |

Auf der Fehlerseite wird nicht mehr nachgeladen.

`SessionNotFoundError` ist eine eigene Fehlerklasse. Damit kann der Tisch «Session gibt es nicht (mehr)» von einem kurzen Netzwerkproblem unterscheiden.

### Abgeleitete Werte statt eigenem State

Der einzige State für die Tischdaten ist `session`. Alles andere wird bei jedem Rendern daraus berechnet:

- `participants`, `participantCount`, `participantHasVotedCount`
- `deck`, `revealed`, `deckLocked`
- `me` (die eigene Person) und `activeCard`

Das entspricht der Vorgabe «Single Source of Truth» aus den Requirements.

### Weitere Details

- Die Teilnehmerliste wird mit `participants.map(...)` gerendert, der `key` ist die `id` vom Server.
- `getInitials` liegt als eigene Hilfsfunktion in `src/initials.ts`.
- Die Avatar-Farbe liefert die API nicht. Sie wird aus der Position abgeleitet: die eigene Person in Safran, alle anderen abwechselnd.
- `ProgressBar` fängt den Fall `max === 0` ab, damit bei einem leeren Tisch nicht durch null geteilt wird.

## 2. Aufgedeckte Karten in der Teilnehmerliste (21.12.2026)

Nach dem Aufdecken zeigt die Teilnehmerliste den gewählten Wert jeder Person.

`Participant` hat dafür die Prop `vote: string | null`. Zusammen mit `voted` ergeben sich drei Anzeigen:

| Situation                       | `voted` | `vote` | Anzeige   |
| ------------------------------- | ------- | ------ | --------- |
| verdeckt, noch nicht abgestimmt | `false` | `null` | «…»       |
| verdeckt, abgestimmt            | `true`  | `null` | Häkchen   |
| aufgedeckt, abgestimmt          | `true`  | `"5"`  | Karte «5» |
| aufgedeckt, nicht abgestimmt    | `false` | `null` | «…»       |

Beide Props sind nötig: Solange die Runde verdeckt ist, schickt der Server bei allen `vote: null` (`server/src/views.ts`). Sonst könnte man die Karten der anderen im Network-Tab der DevTools lesen. Wer schon abgestimmt hat, verrät in dieser Phase nur `hasVoted`.

Die Pause-Karte hat auf dem Server den Wert `pause`. In der Liste wird sie als «Pause» angezeigt.

## 3. Durchschnitt und Einigkeit (21./22.12.2026)

**Stand:** umgesetzt auf dem Branch `feat/average-and-consensus`, noch nicht in `main`.

Anforderung: Abschnitt 2, Punkt «Aufdecken & Reset» in `requirments/requirements.md`.

### Aufbau

Die Berechnung liegt in `src/results.ts`. Die Datei enthält nur reine Funktionen ohne React und ohne JSX, darum `.ts` und nicht `.tsx`.

| Funktion                       | Aufgabe                                                      | exportiert |
| ------------------------------ | ------------------------------------------------------------ | ---------- |
| `toNumber(vote, deck)`         | macht aus einer Karte eine Zahl, oder `null` ohne Zahlenwert | nein       |
| `getAverage(votes, deck)`      | Durchschnitt aller Stimmen mit Zahlenwert, oder `null`       | ja         |
| `formatAverage(average, deck)` | Text für die Anzeige                                         | ja         |
| `isConsensus(participants)`    | `true`, wenn sich alle einig sind                            | ja         |

`Table.tsx` leitet daraus drei Konstanten ab: `votes`, `average` und `consensus`. Es gibt dafür keinen eigenen State. Vor dem Aufdecken sind alle Stimmen `null`, darum ist `average` dann `null` und `consensus` ist `false`.

### Anzeige

Der Block oben am Tisch hat zwei Zustände:

- **verdeckt:** Zähler «x von y haben abgestimmt» und Fortschrittsbalken
- **aufgedeckt:** der Durchschnitt

Bei Einigkeit kommt der Hinweistext «Alle sind sich einig.» dazu, und der Block wird grün (CSS-Klasse `round--consensus`). Damit ist die Einigkeit mit Hinweistext und mit eigener visueller Darstellung hervorgehoben.

### Entscheidungen und Begründung

**T-Shirt-Grössen: hinterlegte Zahlenwerte.** Die Requirements überlassen uns, wie der Durchschnitt bei nicht-numerischen Skalen gebildet wird. Wir hinterlegen Zahlenwerte (XS = 1, S = 2, M = 3, L = 4, XL = 5), bilden den Durchschnitt und runden auf die nächste Grösse. Angezeigt wird die Grösse, z. B. «M».

- Grund: Beide Skalen verwenden dieselbe Berechnung, und es gibt immer genau ein Ergebnis. Beim häufigsten Wert wären bei Gleichstand zwei Ergebnisse möglich.
- Nachteil: Die Zahlenwerte tun so, als lägen die Grössen gleich weit auseinander.
- Rundung: `Math.round`. Liegt der Durchschnitt genau zwischen zwei Grössen, wird die grössere angezeigt (2.5 ergibt «M»).

**«?» und «Pause» zählen nicht in den Durchschnitt.** Verlangt ist der Durchschnitt der abgegebenen Schätzungen, und diese beiden Karten sind keine Schätzung. `toNumber` gibt für sie `null` zurück, und `getAverage` teilt nur durch die Anzahl der echten Schätzungen. Beispiel: 8, 8 und «?» ergibt 8.0 und nicht 5.3.

**Keine gültige Schätzung.** Haben alle «?» oder «Pause» gewählt, gibt `getAverage` `null` zurück und die Anzeige ist «-». So erscheint nie «NaN».

**Fibonacci: eine Nachkommastelle,** z. B. «5.8».

**Wann gilt Einigkeit?** Alle drei Bedingungen müssen erfüllt sein:

1. Es sitzen mindestens zwei Personen am Tisch.
2. Alle haben abgestimmt.
3. Alle haben denselben Wert gewählt, und dieser Wert ist eine echte Schätzung (nicht «?» und nicht «Pause»).

Wer nicht abgestimmt hat, gilt also nicht als einverstanden. Fünfmal «?» ist keine Einigkeit.

## 4. Offene Punkte

- **Konfetti bei Einigkeit:** geplant als eigene Komponente mit reinem CSS, ohne Bibliothek. Die Werte der einzelnen Stücke werden aus dem Index abgeleitet und nicht mit `Math.random()` erzeugt, weil der Tisch wegen des Pollings alle 2 Sekunden neu rendert. Bei `prefers-reduced-motion` wird es ausgeblendet. Noch nicht umgesetzt.
- **Text «Deckt automatisch auf, wenn alle abgestimmt haben»** (`Table.tsx`): Das automatische Aufdecken ist nicht umgesetzt. Entweder umsetzen oder den Text entfernen. Verlangt ist es nicht, explizites Aufdecken genügt.
- **Button «vom Tisch entfernen»** (`Participant.tsx`): hat noch keine Funktion. Hängt mit der Strategie gegen Karteileichen zusammen (Requirements 2.2).
- **`ClearButton.tsx`:** Der `className` enthält den Rest eines Ternarys als Text.
- **Einigkeit und späte Beitritte:** Tritt nach dem Aufdecken jemand neu bei, hat diese Person keine Stimme, und die Einigkeit verschwindet wieder.
- **Tests:** Für `src/results.ts` gibt es noch keine Tests. Vitest ist eingerichtet.
- **Branch:** `feat/average-and-consensus` muss vor dem Merge auf den Stand von `main` gebracht werden. Beide enthalten Änderungen an `Table.tsx`.

## 5. KI-Einsatz

Dieser Abschnitt gehört zur KI-Deklaration gemäss Abschnitt 7 der Requirements. Er deckt bisher nur die Arbeit vom 21./22.12.2026 ab.

**Werkzeug:** Claude Code (Anthropic).

**Wofür es eingesetzt wurde**

- Requirements lesen und die Umsetzung laufend damit abgleichen
- Anleitung Schritt für Schritt: welche Datei, welche Stelle, was fehlt noch
- Review nach jedem Schritt, inklusive `pnpm typecheck`, `pnpm lint` und `pnpm format:check`
- Erklärungen: Ternary und `&&` in JSX, `async`/`await`, `export`, `.ts` gegenüber `.tsx`, Array-Methoden

**Von Hand geschrieben (Janik)**

- die Änderungen in `Participant.tsx` und `Table.tsx`
- `src/results.ts` mit allen vier Funktionen

**Von der KI vorgeschlagen und übernommen**

- die Kette `vote !== null ? … : voted ? … : …` in `Participant.tsx` und die Zeile für `voteText`
- das Startgerüst von `src/results.ts`: Import, Konstante `TSHIRT_VALUES` und die Signaturen der Funktionen
- die Rückwärtssuche `Object.keys(TSHIRT_VALUES).find(...)` in `formatAverage`
- die letzte Zeile von `isConsensus` mit `every`
- die JSX-Struktur des Ergebnisblocks in `Table.tsx`

**Direkt von der KI geschrieben**

- die Summe mit `reduce` in `getAverage` (eine Zeile)
- der erste Entwurf dieser Dokumentation

**Noch zu ergänzen:** der KI-Einsatz am 20.12.2026 und davor, sowie die Teile von Fynn.

## 6. Noch zu dokumentieren

Laut Abschnitt 4 der Requirements gehört in die Projektdokumentation:

- [ ] kurze Beschreibung der Funktionsweise und der Komponentenstruktur (bisher nur Teile in Abschnitt 1 bis 3)
- [ ] Übersicht der API-Schnittstellen
- [ ] Lade- und Fehlerzustände (bisher nur der Pokertisch in Abschnitt 1, die Home-Seite fehlt)
- [ ] Strategie gegen Karteileichen mit Begründung (Requirements 2.2)
- [ ] Schritt-für-Schritt-Anleitung zur lokalen Inbetriebnahme von Server und Client
- [ ] vollständige KI-Deklaration (Abschnitt 5 ergänzen)
- [x] Begründung der Variante für nicht-numerische Skalen (Abschnitt 3)

Ausserdem offen: Design und die Arbeit vor dem 20.12.2026.
