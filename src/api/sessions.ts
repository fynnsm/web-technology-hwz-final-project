import type {
  DeckId,
  ParticipantView,
  SessionSummary,
  SessionView,
} from '../types/sessions.ts'

// Alle Funktionen werfen einen Error, wenn der Server nicht mit 2xx antwortet.
// fetch selbst wirft nur, wenn der Server gar nicht erreichbar ist.

export async function listSessions(): Promise<SessionSummary[]> {
  const response = await fetch('/api/sessions')

  if (!response.ok) {
    throw new Error(`Sessions konnten nicht geladen werden: ${response.status}`)
  }

  return (await response.json()) as SessionSummary[]
}

// Eigener Fehler für 404: So kann der Aufrufer "Session gibt es nicht (mehr)"
// von einem kurzen Netzwerkproblem unterscheiden.
export class SessionNotFoundError extends Error {}

export async function getSession(sessionId: string): Promise<SessionView> {
  const response = await fetch(`/api/sessions/${sessionId}`)

  if (response.status === 404) {
    throw new SessionNotFoundError(`Session nicht gefunden: ${sessionId}`)
  }
  if (!response.ok) {
    throw new Error(`Session konnte nicht geladen werden: ${response.status}`)
  }

  const session = (await response.json()) as SessionView
  return session
}

export async function createSession(name: string): Promise<SessionView> {
  const response = await fetch('/api/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })

  if (!response.ok) {
    throw new Error(`Session konnte nicht erstellt werden: ${response.status}`)
  }

  return (await response.json()) as SessionView
}

export async function deleteSession(id: string): Promise<void> {
  const response = await fetch(`/api/sessions/${id}`, { method: 'DELETE' })

  // 204 hat keinen Body, darum kein response.json()
  if (!response.ok) {
    throw new Error(`Session konnte nicht gelöscht werden: ${response.status}`)
  }
}

// Beitreten ist idempotent: Derselbe Name gibt denselben Teilnehmer zurück.
export async function joinSession(
  sessionId: string,
  name: string,
): Promise<ParticipantView> {
  const response = await fetch(`/api/sessions/${sessionId}/participants`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })

  if (!response.ok) {
    throw new Error(`Beitreten fehlgeschlagen: ${response.status}`)
  }

  return (await response.json()) as ParticipantView
}

export async function leaveSession(
  sessionId: string,
  participantId: string,
): Promise<void> {
  const response = await fetch(
    `/api/sessions/${sessionId}/participants/${participantId}`,
    { method: 'DELETE' },
  )

  if (!response.ok) {
    throw new Error(`Verlassen fehlgeschlagen: ${response.status}`)
  }
}

// Der Server antwortet mit 409, solange in einer verdeckten Runde Stimmen liegen.
export async function setDeck(id: string, deck: DeckId): Promise<SessionView> {
  const response = await fetch(`/api/sessions/${id}/deck`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deck }),
  })

  if (!response.ok) {
    throw new Error(`Skala konnte nicht gewechselt werden: ${response.status}`)
  }

  return (await response.json()) as SessionView
}

// vote = null nimmt die Stimme zurück.
export async function castVote(
  sessionId: string,
  participantId: string,
  vote: string | null,
): Promise<ParticipantView> {
  const response = await fetch(
    `/api/sessions/${sessionId}/participants/${participantId}/vote`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vote }),
    },
  )

  if (!response.ok) {
    throw new Error(`Abstimmen fehlgeschlagen: ${response.status}`)
  }

  return (await response.json()) as ParticipantView
}

// true = aufdecken, false = neue Runde (löscht alle Stimmen).
export async function setRevealed(
  id: string,
  revealed: boolean,
): Promise<SessionView> {
  const response = await fetch(`/api/sessions/${id}/revealed`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ revealed }),
  })

  if (!response.ok) {
    throw new Error(`Aufdecken fehlgeschlagen: ${response.status}`)
  }

  return (await response.json()) as SessionView
}
