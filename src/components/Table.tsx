import { Header } from './Header.tsx'
import { ProgressBar } from './ProgressBar.tsx'
import { Button } from './Button.tsx'
import { ClearButton } from './ClearButton.tsx'
import { SegmentedControl } from './SegmentedControl.tsx'
import { PokerCard } from './PokerCard.tsx'
import { Participant } from './Participant.tsx'
import './Table.css'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import {
  castVote,
  getSession,
  joinSession,
  leaveSession,
  SessionNotFoundError,
  setDeck,
  setRevealed,
} from '../api/sessions.ts'
import { NAME_KEY } from '../storage.ts'
import { getInitials } from '../initials.ts'
import type { DeckId, SessionView } from '../types/sessions.ts'
import { formatAverage, getAverage, isConsensus } from '../results.ts'

// So oft wird der Tisch neu geladen (Polling)
const POLL_INTERVAL_MS = 2000

// Wie im Prototyp: die eigene Person in Safran, alle anderen abwechselnd.
// Die API liefert keine Farbe, darum wird sie aus der Position abgeleitet.
function getAvatarColor(
  isYou: boolean,
  index: number,
): 'butter' | 'saffron' | 'sage' {
  if (isYou) {
    return 'saffron'
  }
  return index % 2 === 0 ? 'sage' : 'butter'
}

const CARDS: Record<DeckId, string[]> = {
  fibonacci: ['0', '1', '2', '3', '5', '8', '13', '21', '?'],
  tshirt: ['XS', 'S', 'M', 'L', 'XL', '?'],
}

// Anzeigename im Umschalter -> Deck-ID auf dem Server
const DECK_OPTIONS: Record<string, DeckId> = {
  Fibonacci: 'fibonacci',
  'T-Shirt': 'tshirt',
}

function cardLabel(value: string) {
  if (value === '?') return 'Unsicher'
  if (CARDS.tshirt.includes(value)) return `Grösse ${value}`
  return value === '1' ? '1 Punkt' : `${value} Punkte`
}

export function Table() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const [name] = useState(() => (localStorage.getItem(NAME_KEY) ?? '').trim())
  const [joinFailed, setJoinFailed] = useState(false)
  const [selectedCard, setSelectedCard] = useState<string | null>(null)
  // Die Session wurde gelöscht, während man am Tisch sass
  const [sessionGone, setSessionGone] = useState(false)
  // In beiden Fällen: Fehlerseite zeigen und nicht mehr nachladen
  const sessionUnavailable = joinFailed || sessionGone
  // null = noch nie geladen (Ladezustand)
  const [session, setSession] = useState<SessionView | null>(null)
  const isLoading = session === null
  const participants = session?.participants ?? []
  const participantCount = participants.length
  const participantHasVotedCount = participants.filter((p) => p.hasVoted).length
  // Skala und Runde kommen vom Server, damit alle am Tisch dieselbe sehen.
  const deck: DeckId = session?.deck ?? 'fibonacci'
  const revealed = session?.revealed ?? false
  const deckOption = deck === 'fibonacci' ? 'Fibonacci' : 'T-Shirt'
  // Gesperrt: In einer verdeckten Runde liegen schon Stimmen (der Server prüft das auch).
  const deckLocked = !revealed && participantHasVotedCount > 0
  const votes = participants.map((p) => p.vote).filter((v) => v !== null)
  const average = getAverage(votes, deck)
  const consensus = isConsensus(participants)
  // Gelb nur, solange der Server die eigene Stimme kennt (neue Runde = wieder frei)
  const me = participants.find((p) => p.name === name)
  const activeCard = me?.hasVoted ? selectedCard : null
  // Ref statt State: Die Cleanup-Funktion braucht den aktuellen Wert,
  // und die ID ändert nichts an der Anzeige.
  const participantIdRef = useRef<string | null>(null)

  // Beim Betreten am Server anmelden, beim Unmount wieder abmelden.
  useEffect(() => {
    if (!sessionId || name === '') {
      return
    }
    const id = sessionId
    let ignore = false

    async function join() {
      try {
        const participant = await joinSession(id, name)
        if (!ignore) {
          participantIdRef.current = participant.id
        }
      } catch {
        if (!ignore) {
          setJoinFailed(true)
        }
      }
    }
    void join()

    return () => {
      ignore = true
      const participantId = participantIdRef.current
      if (participantId) {
        participantIdRef.current = null
        void leaveSession(id, participantId).catch(() => {})
      }
    }
  }, [sessionId, name])

  // Session beim Betreten laden und danach regelmässig nachladen (Polling),
  // damit neue Teilnehmende und Stimmen von selbst erscheinen.
  // Auf der Fehlerseite wird nicht mehr nachgeladen.
  useEffect(() => {
    if (!sessionId || sessionUnavailable) {
      return
    }
    const id = sessionId
    let ignore = false

    async function fetchSession() {
      try {
        const loaded = await getSession(id)
        // Antwort verwerfen, wenn der Tisch inzwischen verlassen wurde
        if (!ignore) {
          setSession(loaded)
        }
      } catch (error) {
        // 404: Die Session wurde gelöscht, also Fehlerseite zeigen.
        // Alles andere (z.B. kurzer Netzwerkausfall): letzten Stand behalten,
        // der nächste Durchlauf versucht es wieder.
        if (!ignore && error instanceof SessionNotFoundError) {
          setSessionGone(true)
        }
      }
    }

    void fetchSession()
    const intervalId = setInterval(() => void fetchSession(), POLL_INTERVAL_MS)

    return () => {
      ignore = true
      clearInterval(intervalId)
    }
  }, [sessionId, sessionUnavailable])

  async function handleSelectDeck(option: string) {
    const nextDeck = DECK_OPTIONS[option]
    if (!sessionId || !nextDeck || nextDeck === deck) {
      return
    }
    try {
      setSession(await setDeck(sessionId, nextDeck))
      setSelectedCard(null)
    } catch {
      // z. B. 409, weil schon abgestimmt wurde: der nächste Poll zeigt den Stand
    }
  }

  async function handleVote(value: string) {
    const participantId = participantIdRef.current
    if (!sessionId || !participantId || revealed) {
      return
    }
    try {
      await castVote(sessionId, participantId, value)
      setSelectedCard(value)
      setSession(await getSession(sessionId))
    } catch {
      // Auswahl bleibt unverändert
    }
  }

  // Stimme zurücknehmen: Server löscht sie, die Karte ist wieder frei.
  async function handleClearVote() {
    const participantId = participantIdRef.current
    if (!sessionId || !participantId || revealed) {
      return
    }
    try {
      await castVote(sessionId, participantId, null)
      setSelectedCard(null)
      setSession(await getSession(sessionId))
    } catch {
      // Auswahl bleibt unverändert
    }
  }

  async function handleReveal() {
    if (!sessionId) {
      return
    }
    try {
      setSession(await setRevealed(sessionId, !revealed))
    } catch {
      // Der nächste Poll zeigt den echten Stand
    }
  }

  async function handleLeave() {
    const participantId = participantIdRef.current
    if (sessionId && participantId) {
      // Auf null setzen, damit die Cleanup-Funktion nicht nochmals abmeldet
      participantIdRef.current = null
      try {
        await leaveSession(sessionId, participantId)
      } catch {
        // Verlassen soll auch klappen, wenn der Server nicht antwortet
      }
    }
    navigate('/')
  }

  // Ohne Namen kann man nicht beitreten: zurück zur Namenseingabe
  if (name === '') {
    return <Navigate to="/" replace />
  }

  if (sessionUnavailable) {
    return (
      <>
        <Header userName={name} />
        <main className="container">
          <h1>Session nicht gefunden</h1>
          <p>
            Diese Session gibt es nicht (mehr), oder der Server antwortet nicht.
          </p>
          <Link to="/">Zurück zur Startseite</Link>
        </main>
      </>
    )
  }

  return (
    <>
      <Header userName={name} onLeave={handleLeave} />
      <main className="container table">
        <section className="table__main">
          {/* Abstimmungsstatus (vor dem Aufdecken) */}
          <div
            className={
              consensus ? 'panel round round--consensus' : 'panel round'
            }
          >
            {revealed ? (
              <div className="stats">
                <div className="stat">
                  <span className="label">Durchschnitt</span>
                  <span className="stat__value">
                    {formatAverage(average, deck)}
                  </span>
                </div>
                {consensus && (
                  <span className="round__count">Alle sind sich einig.</span>
                )}
              </div>
            ) : (
              <div className="round__progress">
                <span className="round__count">
                  {isLoading
                    ? 'Tisch wird geladen …'
                    : `${participantHasVotedCount} von ${participantCount} haben abgestimmt`}
                </span>
                <ProgressBar
                  value={participantHasVotedCount}
                  max={participantCount}
                  label="Abgegebene Stimmen"
                />
                <span className="label">
                  Deckt automatisch auf, wenn alle abgestimmt haben
                </span>
              </div>
            )}
            <Button onClick={() => void handleReveal()}>
              {revealed ? 'Neue Runde' : 'Karten aufdecken'}
            </Button>
          </div>

          <section className="deck" aria-labelledby="deck-title">
            <div className="deck__head">
              <div className="deck__title">
                <h1 id="deck-title">Deine Karte</h1>
                <span className="label">Story Points</span>
              </div>
              <SegmentedControl
                label="Schätzskala"
                options={Object.keys(DECK_OPTIONS)}
                selected={deckOption}
                onSelect={(option) => void handleSelectDeck(option)}
                disabled={deckLocked}
              />
            </div>
            {deckLocked && (
              <p className="label">
                Skala ist gesperrt, solange in dieser Runde abgestimmt wird.
              </p>
            )}

            <div className="cards">
              {CARDS[deck].map((value) => (
                <PokerCard
                  key={value}
                  label={cardLabel(value)}
                  selected={activeCard === value}
                  onClick={() => void handleVote(value)}
                >
                  {value}
                </PokerCard>
              ))}
              <PokerCard
                label="Pause"
                selected={activeCard === 'pause'}
                onClick={() => void handleVote('pause')}
              >
                <svg
                  width="30"
                  height="30"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M17 8h1a4 4 0 0 1 0 8h-1" />
                  <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
                  <path d="M6 2v2M10 2v2M14 2v2" />
                </svg>
              </PokerCard>
            </div>
            <div className="panel round">
              <div className="round__progress">
                <span className="round__count">
                  {isLoading
                    ? 'Tisch wird geladen …'
                    : `Deine Schätzung: ${activeCard || 'nicht abgestimmt'}`}
                </span>
                <span className="label">Bis zum Aufdecken änderbar.</span>
              </div>
              <ClearButton
                onClick={() => void handleClearVote()}
                disabled={revealed || !me?.hasVoted}
              />
            </div>
          </section>
        </section>

        <aside
          className="panel participants"
          aria-labelledby="participants-title"
        >
          <div className="participants__head">
            <h2 id="participants-title">Teilnehmende</h2>
            <span className="label">
              {isLoading ? 'Lädt …' : `${participantCount} Teilnehmer`}
            </span>
          </div>

          <ul>
            {participants.map((participant, index) => {
              const isYou = participant.name === name
              return (
                <Participant
                  key={participant.id}
                  name={participant.name}
                  initials={getInitials(participant.name)}
                  avatarColor={getAvatarColor(isYou, index)}
                  voted={participant.hasVoted}
                  isYou={isYou}
                  vote={participant.vote}
                />
              )
            })}
          </ul>
        </aside>
      </main>
    </>
  )
}
