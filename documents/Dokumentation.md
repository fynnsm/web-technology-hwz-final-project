# Projektdokumentation Scrum Poker

Leistungsnachweis «Web Technology» (HWZ). Anforderungen: `requirments/requirements.md`.

**Stand: 22.12.2026.** Die Dokumentation erzählt das Projekt in der Reihenfolge, in der es entstanden ist: vom statischen HTML-Prototyp über die React-Komponenten bis zur Anbindung an die API. Sie ist noch nicht vollständig. Was laut Requirements noch fehlt, steht in Abschnitt 10.

## Verlauf im Überblick

| Phase | Zeitraum            | Inhalt                                                             |
| ----- | ------------------- | ------------------------------------------------------------------ |
| 0     | 29.09. – 20.10.2026 | Projektstart: Repository, Anforderungen, No-Gos                    |
| 1     | 27.10. – 03.11.2026 | Statischer HTML-Prototyp mit CSS                                   |
| 2     | 03.11. – 19.11.2026 | Von HTML zu React: erst zwei grosse, dann viele kleine Komponenten |
| 3     | 26.11.2026          | Projekt-Setup: Tooling, CI, Pull Requests                          |
| 4     | 26.11.2026          | Server, Routing und erste API-Anbindung                            |
| 5     | 20. – 21.12.2026    | Der Pokertisch wird interaktiv                                     |
| 6     | 21. – 22.12.2026    | Aufdecken: Karten, Durchschnitt und Einigkeit                      |
| 7     | 22.12.2026          | Deployment auf Render                                              |

## Entscheide im Überblick

Alle wichtigen Entscheide auf einen Blick. Die ausführliche Begründung steht im genannten Abschnitt.

**†** = Die Begründung ist nachträglich aus dem Code abgeleitet und muss von der Gruppe noch bestätigt oder angepasst werden.

### Architektur und Daten

| Entscheid | Alternative | Begründung | Abschnitt |
| --- | --- | --- | --- |
| Zuerst ein statischer HTML-Prototyp, dann React | direkt in React beginnen | Beim Umbau war schon klar, welche Ansichten und Zustände es braucht. † | 1, 2 |
| Kleine Komponenten mit je eigener CSS-Datei | zwei grosse Komponenten wie am Anfang | `App` und `Table` waren je über 300 Zeilen lang. Wiederkehrende Teile gibt es jetzt nur einmal. † | 2 |
| Express-Vorlage aus dem Kurs, Daten im Arbeitsspeicher | Datenbank | Die Requirements verlangen keine Persistenz. Nachteil: Nach einem Neustart sind alle Sessions weg. | 4 |
| Alle Server-Aufrufe in `src/api/sessions.ts` | `fetch` direkt in den Komponenten | URLs und Fehlerprüfung stehen an einer Stelle. † | 4 |
| Polling: Tisch alle 2 Sekunden, Session-Liste alle 3 Sekunden | WebSockets | Beides ist erlaubt. Polling kommt mit den vorhandenen REST-Routen aus. Nachteil: Änderungen erscheinen bis zu 2 bzw. 3 Sekunden verzögert. † | 4, 5 |
| Nur `session` als State für die Tischdaten, der Rest wird abgeleitet | eigener State für Zähler, Durchschnitt usw. | «Single Source of Truth»: Die Werte können nicht auseinanderlaufen. | 5 |
| Benutzername im `localStorage` | `sessionStorage` | Der Name bleibt auch nach dem Schliessen des Tabs erhalten. † | 4 |
| Kein React Context | `UserContext` für den Namen | Context ist freiwillig. Home und Tisch lesen den Namen selbst aus dem Storage, er wird höchstens eine Ebene weitergereicht. † | 4 |

### Verhalten am Pokertisch

| Entscheid | Alternative | Begründung | Abschnitt |
| --- | --- | --- | --- |
| Der Name ist der Schlüssel beim Beitreten (Vorgabe der Server-Vorlage) | jeder Beitritt erzeugt eine neue Person | Nach einem Reload sitzt man wieder am selben Platz, ohne Duplikat. Nachteil: Zwei Personen mit demselben Namen teilen sich einen Platz. | 4 |
| Der Server schickt Stimmen erst nach dem Aufdecken (Vorgabe der Server-Vorlage) | Stimmen mitschicken und im Client verdecken | Sonst wären die Karten der anderen im Network-Tab lesbar. | 5, 6 |
| Aufdecken von Hand mit dem Button | automatisch, sobald alle abgestimmt haben | Die Requirements erlauben beides. So kann man die eigene Karte bis zum Aufdecken ändern. † | 6 |
| Skala gesperrt, solange in einer verdeckten Runde Stimmen liegen | jederzeit wechseln | Sonst würden in einer Runde zwei Skalen gemischt. | 5 |
| Bei einem kurzen Netzwerkfehler bleibt der letzte Stand stehen, nur ein 404 führt zur Fehlerseite | bei jedem Fehler die Fehlerseite zeigen | Ein kurzer Ausfall soll niemanden vom Tisch werfen. Der nächste Poll versucht es wieder. | 5 |

### Durchschnitt und Einigkeit

| Entscheid | Alternative | Begründung | Abschnitt |
| --- | --- | --- | --- |
| T-Shirt-Grössen mit Zahlenwerten (XS = 1 bis XL = 5), gerundet auf die nächste Grösse | häufigster Wert | Gleiche Berechnung für beide Skalen, und es gibt immer genau ein Ergebnis. | 6 |
| «?» und «Pause» zählen nicht in den Durchschnitt | als 0 zählen | Beide Karten sind keine Schätzung. | 6 |
| Einigkeit erst ab zwei Personen und nur, wenn alle dieselbe echte Schätzung haben | Personen ohne Stimme ignorieren | Wer nicht abgestimmt hat, gilt nicht als einverstanden. | 6 |
| Berechnung als reine Funktionen in `src/results.ts` | Berechnung direkt in `Table.tsx` | Die Logik ist von der Anzeige getrennt und ohne React testbar. † | 6 |

### Zusammenarbeit und Deployment

| Entscheid | Alternative | Begründung | Abschnitt |
| --- | --- | --- | --- |
| Geschützter `main`, Änderungen nur über Pull Requests mit grüner CI | direkt auf `main` pushen | Nur Code, der die Prüfungen besteht, kommt auf `main`. | 3 |
| Hosting bei Render | Cloudflare Workers | Render führt Express als normalen Node-Prozess aus, die Daten im Arbeitsspeicher funktionieren also weiter. Workers teilen keinen Arbeitsspeicher, der Server müsste dafür umgebaut werden. | 7 |
| Ein Service für Frontend und API | zwei getrennte Services | Gleiche Adresse, darum kein CORS nötig. | 7 |
| Deployment von Hand mit Versionsangabe | bei jedem Merge auf `main` | Ein Deploy löscht alle laufenden Sessions. Auch ein früherer Stand lässt sich wieder deployen. | 7 |

### Noch nicht entschieden

- **Strategie gegen Karteileichen** (Requirements 2.2): Pflicht, inklusive Begründung. Bisher gibt es nur den Button zum Entfernen, noch ohne Funktion.
- **Späte Beitritte nach dem Aufdecken:** Soll die Einigkeit verschwinden, wenn jemand ohne Stimme dazukommt? Aktuell ist das so.
- **Konfetti bei Einigkeit:** geplant, nicht verlangt.

## 0. Projektstart (29.09. – 20.10.2026)

- Repository angelegt, mit `README.md`.
- Ordner `requirments/` mit den Anforderungen des Dozenten (`requirements.md`).
- Ordner `documents/` für Designnotizen und Unterrichtsnotizen.
- `requirments/NoGos.md` mit unseren Coding-Regeln, z. B. kein `var`, sondern `const`.

## 1. Statischer HTML-Prototyp (27.10. – 03.11.2026)

Bevor es React gab, haben wir die App als statische Seiten gebaut. Der Prototyp liegt weiterhin in `html_prototype/`.

**Zwei Seiten, wie später die zwei Routen**

- `index.html`: Home mit Namenseingabe, «Session erstellen» und der Liste der offenen Sessions
- `pokertisch.html`: der Tisch mit Abstimmungsstatus, Kartenauswahl und Teilnehmerliste

**CSS**

- Am 27.10. gab es eine gemeinsame Datei `styles.css`.
- Am 03.11. haben wir sie in `index.css` und `pokertisch.css` aufgeteilt, eine Datei pro Seite.
- Farben, Radien und Schriften sind als CSS-Variablen (Design-Tokens) in `:root` definiert: Farbschema «Sanftes Safran Spa», Schriften Geist und Geist Mono.
- Das Layout nutzt Flexbox und Grid.

**Zustände schon im Prototyp**

Der Prototyp enthält als HTML-Kommentare bereits die Zustände, die erst später dynamisch wurden:

- Fehlerzustand eines Eingabefelds (Klasse `field--error`)
- leerer Zustand der Session-Liste
- Ergebnis nach dem Aufdecken (Durchschnitt) und die Konsens-Variante (Klasse `round--consensus`)

So wussten wir beim Umbau auf React, welche Zustände jede Ansicht braucht. Das CSS dafür war beim Einbau in Phase 6 schon vorhanden.

> **Noch zu ergänzen:** Begründung der Designentscheide (Farben, Schriften, Layout) und ein Screenshot.

## 2. Von HTML zu React (03.11. – 19.11.2026)

**Schritt 1: Prototyp nach TSX übertragen (03.11.)**

- Neues Projekt mit Vite, React und TypeScript.
- Das HTML des Prototyps wurde in zwei grosse Komponenten übertragen: `App.tsx` für die Home-Seite und `Table.tsx` für den Pokertisch, dazu `Header.tsx`.
- Beide Komponenten waren jeweils über 300 Zeilen lang, und alle Inhalte waren fest eingetragen.
- Erste eigene kleine Komponente: `Button`.

**Schritt 2: In kleine Komponenten aufteilen (19.11., nach Block 4)**

Wiederkehrende Teile wurden zu eigenen Komponenten, jede mit eigener CSS-Datei. `App.tsx` und `Table.tsx` setzen sie nur noch zusammen. Die globalen Styles und die Design-Tokens liegen seither in `src/index.css`.

| Komponente         | Aufgabe                                                    | wichtigste Props                                       |
| ------------------ | ---------------------------------------------------------- | ------------------------------------------------------ |
| `Header`           | Kopfzeile mit Benutzername und Verlassen-Button            | `userName`, `onLeave`                                  |
| `Button`           | Primärbutton                                               | `children`, `onClick`, `disabled`, `block`             |
| `IconButton`       | Button mit Icon und Text für Screenreader                  | `label`, `children`, `onClick`                         |
| `TextField`        | Eingabefeld mit Label, Hinweis und Fehlerzustand           | `value`, `onChange`, `invalid`, `error`                |
| `SessionItem`      | ein Eintrag in der Session-Liste mit Beitreten und Löschen | `id`, `name`, `participantCount`, `onJoin`, `onDelete` |
| `EmptyState`       | Hinweis, wenn die Session-Liste leer ist                   | `title`, `text`                                        |
| `PokerCard`        | eine Karte zum Anklicken                                   | `label`, `selected`, `onClick`                         |
| `SegmentedControl` | Umschalter zwischen den Schätzskalen                       | `options`, `selected`, `onSelect`, `disabled`          |
| `ProgressBar`      | Fortschritt der abgegebenen Stimmen                        | `value`, `max`, `label`                                |
| `Participant`      | eine Person in der Teilnehmerliste                         | `name`, `voted`, `vote`, `isYou`                       |
| `Avatar`           | Kreis mit Initialen                                        | `initials`, `color`                                    |

Später dazugekommen: `NotFound` (Phase 4) und `ClearButton` (Phase 5).

**Datenfluss:** Die Seiten-Komponenten `App` und `Table` halten den State und geben Werte und Handler als Props nach unten. Die kleinen Komponenten haben keinen eigenen Server-Zustand.

> **Noch zu ergänzen:** Komponentenbaum als Grafik oder Liste (wer rendert wen).

## 3. Projekt-Setup und Qualitätssicherung (26.11.2026)

- Die App liegt seither direkt im Repository-Root. Paketmanager ist pnpm.
- Linting mit oxlint, Formatierung mit Prettier, Tests mit Vitest.
- GitHub Actions führt bei jedem Pull Request Typecheck, Lint, Format-Prüfung, Tests und Build aus (`.github/workflows/ci.yaml`).
- Der Branch `main` ist geschützt. Änderungen laufen über Feature-Branches und Pull Requests und werden erst nach grüner CI gemergt.
- Dependabot schlägt Updates der Abhängigkeiten als Pull Requests vor.

Die Einzelheiten stehen im `README.md`, Abschnitt «Qualitätssicherung und Abhängigkeiten».

## 4. Server, Routing und erste API-Anbindung (26.11.2026)

**Server**

- Der Express-Server ist die Vorlage aus dem Kurs. Er liegt in `server/` und ist über einen pnpm-Workspace eingebunden.
- Die Daten liegen im Arbeitsspeicher und sind nach einem Neustart weg.
- Der Vite-Entwicklungsserver leitet alle Requests auf `/api` an `http://localhost:3000` weiter (`vite.config.ts`). Im Client wird deshalb immer relativ gefetcht, z. B. `fetch('/api/sessions')`.

**API-Schicht im Client**

Alle Server-Aufrufe stehen in `src/api/sessions.ts`, die Antwort-Types in `src/types/sessions.ts`. Die Komponenten rufen `fetch` nie direkt auf. Jede Funktion wirft einen Fehler, wenn der Server nicht mit 2xx antwortet.

In dieser Phase kamen dazu: `listSessions`, `createSession`, `deleteSession`, `joinSession` und `leaveSession`.

**Routing**

Mit React Router, definiert in `src/main.tsx`:

| Route                  | Komponente | Zweck                                       |
| ---------------------- | ---------- | ------------------------------------------- |
| `/`                    | `App`      | Name eingeben, Session erstellen, beitreten |
| `/sessions/:sessionId` | `Table`    | Pokertisch der Session                      |
| `*`                    | `NotFound` | Fallback für unbekannte Adressen            |

Die Session-ID kommt über `useParams` aus der URL. Nach dem Erstellen einer Session wird mit `useNavigate` auf den Tisch navigiert.

**Home-Seite**

- Der Name liegt im `localStorage` unter dem Schlüssel `NAME_KEY` (`src/storage.ts`). Home und Tisch verwenden denselben Schlüssel. Jede Änderung wird sofort gespeichert.
- Leere Eingaben oder nur Leerzeichen werden abgefangen und am Feld angezeigt.
- Die Liste der offenen Sessions wird beim Betreten geladen und danach alle 3 Sekunden neu (Polling). Das Intervall wird in der Cleanup-Funktion gestoppt.
- Sessions lassen sich aus der Liste löschen.

**Pokertisch**

- Beim Betreten meldet sich der Client mit dem Namen am Server an (`joinSession`).
- Verlassen geht über den Leave-Button und zusätzlich über die Cleanup-Funktion des `useEffect`, wenn die Komponente unmountet.

> **Noch zu ergänzen:** vollständige Übersicht der API-Routen mit Methode und Status-Codes, und die Lade- und Fehlerzustände der Home-Seite.

## 5. Der Pokertisch wird interaktiv (20. – 21.12.2026)

### Karten und Schätzskala

- Die Karten sind anklickbar, die gewählte Karte ist hervorgehoben.
- Zwei Skalen: Fibonacci und T-Shirt-Grössen, umschaltbar mit dem `SegmentedControl`.
- Die aktive Skala gehört zum Session-Zustand auf dem Server (`setDeck`) und ist damit für alle am Tisch gleich.
- Zusätzlich zu den Schätzwerten gibt es die Karten «?» und «Pause».

### Teilnehmerliste pro Session

Vorher zeigte der Tisch fest eingetragene Beispielpersonen. Seit diesem Schritt kommen alle Angaben vom Server.

- `getSession` lädt den Zustand einer Session.
- `Table.tsx` lädt die Session beim Betreten und danach alle 2 Sekunden neu (`POLL_INTERVAL_MS`). So erscheinen neue Teilnehmende und Stimmen ohne Reload.
- Das Intervall wird in der Cleanup-Funktion des `useEffect` mit `clearInterval` aufgeräumt.
- Eine `ignore`-Variable verwirft Antworten, die erst nach dem Verlassen des Tischs eintreffen.
- Die Liste wird mit `participants.map(...)` gerendert, der `key` ist die `id` vom Server.
- `getInitials` liegt als eigene Hilfsfunktion in `src/initials.ts`.
- Die Avatar-Farbe liefert die API nicht. Sie wird aus der Position abgeleitet: die eigene Person in Safran, alle anderen abwechselnd.
- `ProgressBar` fängt den Fall `max === 0` ab, damit bei einem leeren Tisch nicht durch null geteilt wird.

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

### Abstimmen, Aufdecken und neue Runde

- `castVote` schickt die gewählte Karte an den Server.
- `setRevealed(true)` deckt für alle auf. `setRevealed(false)` startet eine neue Runde und löscht alle Stimmen.
- Nach dem Aufdecken ist Abstimmen gesperrt, bis eine neue Runde startet.
- Der Server schickt die Stimmen erst nach dem Aufdecken mit. Welche Karte man selbst gewählt hat, merkt sich darum das Frontend (`selectedCard`).

### Skala sperren, solange abgestimmt wird

Liegen in einer verdeckten Runde schon Stimmen, lässt sich die Skala nicht wechseln. Sonst würden in einer Runde zwei Skalen gemischt.

- Im Client ist der Umschalter dann deaktiviert (`deckLocked`), mit einem Hinweistext.
- Der Server prüft dasselbe und antwortet mit 409.

### Stimme zurücknehmen (21.12.)

Der Button «Zurücknehmen» (`ClearButton`) nimmt die eigene Stimme zurück, solange nicht aufgedeckt ist. Unter den Karten steht die aktuelle eigene Schätzung.

## 6. Aufdecken: Karten, Durchschnitt und Einigkeit (21. – 22.12.2026)

**Stand:** umgesetzt auf dem Branch `feat/average-and-consensus`, auf dem Stand von `main` (22.12.2026), aber noch nicht dorthin gemergt.

Anforderung: Abschnitt 2, Punkt «Aufdecken & Reset» in `requirments/requirements.md`.

### Aufgedeckte Karten in der Teilnehmerliste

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

### Berechnung in `src/results.ts`

Die Datei enthält nur reine Funktionen ohne React und ohne JSX, darum `.ts` und nicht `.tsx`.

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

**Aufgedeckt wird von Hand.** Die Requirements erlauben auch automatisches Aufdecken. Der Hinweis «Deckt automatisch auf, wenn alle abgestimmt haben» stammte aus dem Prototyp und traf nie zu, darum haben wir ihn entfernt.

**Wann gilt Einigkeit?** Alle drei Bedingungen müssen erfüllt sein:

1. Es sitzen mindestens zwei Personen am Tisch.
2. Alle haben abgestimmt.
3. Alle haben denselben Wert gewählt, und dieser Wert ist eine echte Schätzung (nicht «?» und nicht «Pause»).

Wer nicht abgestimmt hat, gilt also nicht als einverstanden. Fünfmal «?» ist keine Einigkeit.

## 7. Deployment auf Render (22.12.2026)

### Aufbau

Die App läuft als ein einziger Web Service bei Render. Express liefert die API unter `/api` und das gebaute Frontend aus `dist/`. Frontend und API haben damit dieselbe Adresse, CORS ist nicht nötig.

- Alle anderen Pfade beantwortet der Server mit `index.html`. So funktioniert auch ein Reload auf `/sessions/:sessionId`.
- Unbekannte Routen unter `/api` antworten weiterhin mit 404 als JSON.
- `/api/health` dient Render als Health Check: Erst wenn die neue Version antwortet, wird umgeschaltet.
- Die Node-Version steht in `.node-version`, die Service-Konfiguration in `render.yaml`.

### Zwei Workflows

- **CI** (`ci.yaml`) prüft jeden Pull Request und jeden Merge auf `main`.
- **Deploy** (`deploy.yaml`) wird von Hand gestartet und bekommt eine Version von `main` (Tag oder Commit-ID). Er prüft, ob die Version auf `main` liegt und ihre CI erfolgreich war, und ruft dann den Deploy Hook von Render auf. Die URL des Hooks liegt als Secret in GitHub.

Die Bedienung ist im `README.md`, Abschnitt «Deployment», beschrieben.

### Entscheidungen und Begründung

**Deployment getrennt von der CI.** Zuerst hat jeder Merge auf `main` direkt deployt. Wir wollen selbst bestimmen, wann eine neue Version online geht, denn ein Deploy löscht alle laufenden Sessions.

**Versionsangabe statt Deploy-Branch.** Ein zusätzlicher Branch müsste nachgeführt und geschützt werden und lohnt sich vor allem bei mehreren Umgebungen. Mit einer Versionsangabe lässt sich auch ein früherer Stand wieder deployen.

**Auto-Deploy in Render ist ausgeschaltet.** Sonst würde Render an der Pipeline vorbei deployen.

### Einschränkungen

Wir nutzen den Free-Plan. Die Sessions liegen im Arbeitsspeicher und sind nach jedem Deploy oder Neustart weg. Nach 15 Minuten ohne Zugriffe schläft der Service ein, das Aufwachen dauert etwa eine Minute.

## 8. Offene Punkte

- **Konfetti bei Einigkeit:** geplant als eigene Komponente mit reinem CSS, ohne Bibliothek. Die Werte der einzelnen Stücke werden aus dem Index abgeleitet und nicht mit `Math.random()` erzeugt, weil der Tisch wegen des Pollings alle 2 Sekunden neu rendert. Bei `prefers-reduced-motion` wird es ausgeblendet. Noch nicht umgesetzt.
- **Button «vom Tisch entfernen»** (`Participant.tsx`): hat noch keine Funktion. Hängt mit der Strategie gegen Karteileichen zusammen (Requirements 2.2).
- **`ClearButton.tsx`:** Der `className` enthält den Rest eines Ternarys als Text.
- **Einigkeit und späte Beitritte:** Tritt nach dem Aufdecken jemand neu bei, hat diese Person keine Stimme, und die Einigkeit verschwindet wieder.
- **Tests:** Für `src/results.ts` gibt es noch keine Tests. Vitest ist eingerichtet.

## 9. KI-Einsatz

Dieser Abschnitt gehört zur KI-Deklaration gemäss Abschnitt 7 der Requirements. Er deckt bisher nur die Arbeit vom 21./22.12.2026 ab (Phasen 6 und 7).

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
- das Entfernen des Hinweistexts zum automatischen Aufdecken in `Table.tsx`
- der Abschnitt «Entscheide im Überblick». Mit † markierte Begründungen hat die KI aus dem Code abgeleitet
- der erste Entwurf dieser Dokumentation, für die Phasen 0 bis 5 aus der Git-Historie und dem Code zusammengestellt

**Deployment (Phase 7)**

- Die KI hat die Varianten verglichen. Entschieden haben wir uns für den von Hand gestarteten Workflow mit Versionsangabe.
- Direkt von der KI geschrieben: die Änderungen in `server.ts`, `deploy.yaml`, `render.yaml`, `.node-version`, der Abschnitt «Deployment» im `README.md` und Abschnitt 7 dieser Dokumentation. Die Zeilen zum Ausliefern des Frontends in `server.ts` stammen aus einem früheren Vorschlag von Claude.

**Noch zu ergänzen:** der KI-Einsatz in den Phasen 0 bis 5, für beide Gruppenmitglieder.

## 10. Noch zu dokumentieren

Laut Abschnitt 4 der Requirements gehört in die Projektdokumentation:

- [ ] kurze Beschreibung der Funktionsweise und der Komponentenstruktur (Komponenten in Abschnitt 2, Komponentenbaum fehlt)
- [ ] Übersicht der API-Schnittstellen (Funktionen in Abschnitt 4 und 5 erwähnt, Routen-Tabelle fehlt)
- [ ] Lade- und Fehlerzustände (Pokertisch in Abschnitt 5, Home-Seite fehlt)
- [ ] Strategie gegen Karteileichen mit Begründung (Requirements 2.2)
- [ ] Schritt-für-Schritt-Anleitung zur lokalen Inbetriebnahme von Server und Client
- [ ] vollständige KI-Deklaration (Abschnitt 9 ergänzen)
- [x] Begründung der Variante für nicht-numerische Skalen (Abschnitt 6)

Ausserdem offen: Begründung der Designentscheide und Screenshots (Abschnitt 1).
