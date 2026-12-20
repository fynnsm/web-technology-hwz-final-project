import type { ReactNode } from 'react'
import './PokerCard.css'

type PokerCardProps = {
  label: string
  children: ReactNode
  selected?: boolean
  onClick?: () => void
}

export function PokerCard({
  label,
  children,
  selected = false,
  onClick,
}: PokerCardProps) {
  return (
    <button
      className="poker-card"
      type="button"
      aria-pressed={selected}
      aria-label={label}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
