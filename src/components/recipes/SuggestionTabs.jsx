import clsx from 'clsx'
import { FOCUS_RING } from './styles'

const TABS = [
  { value: 'plat-complet', label: 'Plats complets' },
  { value: 'accompagnement', label: 'Accompagnements et soupes' },
]

// Choix entre les deux listes du dossier Suggestions
export default function SuggestionTabs({ value, onChange }) {
  return (
    <div role="group" aria-label="Type de suggestions" className="flex gap-2 overflow-x-auto px-4 pt-3 whitespace-nowrap">
      {TABS.map((tab) => (
        <button
          key={tab.value}
          type="button"
          aria-pressed={value === tab.value}
          onClick={() => onChange(tab.value)}
          className={clsx(
            'h-11 flex-none rounded-[22px] border px-3.5 text-[13px] font-medium transition',
            value === tab.value
              ? 'border-sage-900 bg-sage-900 text-white'
              : 'border-sage-200 bg-white text-sage-700 hover:border-sage-300',
            FOCUS_RING,
            'focus-visible:ring-offset-2',
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
