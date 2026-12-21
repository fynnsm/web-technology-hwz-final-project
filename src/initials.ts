// Initialen für den Avatar. Header und Pokertisch verwenden dieselbe Regel.
export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/)
  const letters =
    words.length > 1 ? words[0][0] + words[1][0] : name.trim().slice(0, 2)
  return letters.toUpperCase()
}
