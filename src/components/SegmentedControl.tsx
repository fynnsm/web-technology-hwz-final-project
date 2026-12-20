import './SegmentedControl.css'

type SegmentedControlProps = {
  label: string
  options: string[]
  selected: string
  onSelect: (option: string) => void
}

export function SegmentedControl({
  label,
  options,
  selected,
  onSelect,
}: SegmentedControlProps) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option}
          className="segmented__option"
          type="button"
          aria-pressed={option === selected}
          onClick={() => onSelect(option)}
        >
          {option}
        </button>
      ))}
    </div>
  )
}
