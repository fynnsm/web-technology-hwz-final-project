import { Header } from './Header.tsx'
import { ProgressBar } from './ProgressBar.tsx'
import { Button } from './Button.tsx'
import { SegmentedControl } from './SegmentedControl.tsx'
import { PokerCard } from './PokerCard.tsx'
import { Participant } from './Participant.tsx'
import './Table.css'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import {
  getSession,
  joinSession,
  leaveSession,
  SessionNotFoundError,
} from '../api/sessions.ts'
import { NAME_KEY } from '../storage.ts'
import { getInitials } from '../initials.ts'
import type { SessionView } from '../types/sessions.ts'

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

const CARD_VALUES = ['0', '1', '2', '3', '5', '8', '13', '21', '?']
const CARD_VALUES_TSHIRT = ['XS', 'S', 'M', 'L', 'XL', '?']

function cardLabel(value: string) {
  if (value === '?') return 'Unsicher'
  if (CARD_VALUES_TSHIRT.includes(value)) return `Grösse ${value}`
  return value === '1' ? '1 Punkt' : `${value} Punkte`
}

export function Table() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const [name] = useState(() => (localStorage.getItem(NAME_KEY) ?? '').trim())
  const [joinFailed, setJoinFailed] = useState(false)
  const [selectedCard, setSelectedCard] = useState<string | null>(null)
  const [scale, setScale] = useState('Fibonacci')
  const cardValues = scale === 'Fibonacci' ? CARD_VALUES : CARD_VALUES_TSHIRT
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
          <div className="panel round">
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
            <Button>Karten aufdecken</Button>
          </div>

          <section className="deck" aria-labelledby="deck-title">
            <div className="deck__head">
              <div className="deck__title">
                <h1 id="deck-title">Deine Karte</h1>
                <span className="label">Story Points</span>
              </div>
              <SegmentedControl
                label="Schätzskala"
                options={['Fibonacci', 'T-Shirt']}
                selected={scale}
                onSelect={(option) => {
                  setScale(option)
                  setSelectedCard(null)
                }}
              />
            </div>

            <div className="cards">
              {cardValues.map((value) => (
                <PokerCard
                  key={value}
                  label={cardLabel(value)}
                  selected={selectedCard === value}
                  onClick={() => setSelectedCard(value)}
                >
                  {value}
                </PokerCard>
              ))}
              <PokerCard
                label="Pause"
                selected={selectedCard === 'pause'}
                onClick={() => setSelectedCard('pause')}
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
                />
              )
            })}
          </ul>
        </aside>
      </main>
    </>
  )
}
