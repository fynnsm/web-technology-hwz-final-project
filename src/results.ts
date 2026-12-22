import type { DeckId, ParticipantView } from './types/sessions.ts'

// Zahlenwerte der T-Shirt-Grössen für den Durchschnitt
const TSHIRT_VALUES: Record<string, number> = {
  XS: 1,
  S: 2,
  M: 3,
  L: 4,
  XL: 5,
}

function toNumber(vote: string, deck: DeckId): number | null {
  if (vote === 'pause' || vote === '?') {
    return null
  }
  if (deck === 'fibonacci') {
    const n = Number(vote)
    if (isNaN(n)) {
      return null
    }
    return n
  } else if (deck === 'tshirt') {
    const n = TSHIRT_VALUES[vote]
    if (n === undefined) {
      return null
    }
    return n
  } else {
    return null
  }
}

export function getAverage(votes: string[], deck: DeckId): number | null {
  const numbers = votes
    .map((vote) => toNumber(vote, deck))
    .filter((n) => n !== null)
  if (numbers.length === 0) {
    return null
  }
  const sum = numbers.reduce((total, n) => total + n, 0)
  return sum / numbers.length
}

export function formatAverage(avg: number | null, deck: DeckId): string {
  if (avg === null) {
    return '-'
  }
  if (deck === 'fibonacci') {
    return avg.toFixed(1)
  } else if (deck === 'tshirt') {
    const closest = Math.round(avg)
    const size = Object.keys(TSHIRT_VALUES).find(
      (key) => TSHIRT_VALUES[key] === closest,
    )
    if (size === undefined) {
      return avg.toString()
    }
    return size
  } else {
    return avg.toString()
  }
}

export function isConsensus(participants: ParticipantView[]): boolean {
  if (participants.length < 2) {
    return false
  }
  const first = participants[0].vote
  if (first === null || first === 'pause' || first === '?') {
    return false
  }
  return participants.every((p) => p.vote === first)
}
