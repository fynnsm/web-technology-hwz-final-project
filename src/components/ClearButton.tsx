import './Button.css'

type ClearButtonProps = {
  onClick: () => void
  disabled?: boolean
}

// Nimmt die eigene Auswahl zurück. Nutzt den sekundären Stil aus Button.css.
export function ClearButton({ onClick, disabled = false }: ClearButtonProps) {
  return (
    <button
      className="btn btn--primary btn--block' : 'btn btn--primary'"
      type="button"
      onClick={onClick}
      disabled={disabled}
    >
      Zurücknehmen
    </button>
  )
}
