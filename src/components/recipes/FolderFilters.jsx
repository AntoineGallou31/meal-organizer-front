import clsx from 'clsx'
import { ChevronDown, Leaf } from 'lucide-react'
import { DISH_TYPES } from '../../lib/dishType'
import { PROTEIN_CATEGORIES } from '../../lib/protein'
import { FOCUS_RING } from './styles'

const FILTER_CHIPS = {
  saison: { label: 'De saison', icon: Leaf },
  'sans-gluten': { label: 'Sans gluten' },
  jamais: { label: 'Jamais faites' },
}

function FilterChip({ pressed, onClick, icon, children }) {
  const Icon = icon

  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={clsx(
        'flex h-11 flex-none items-center gap-1.5 rounded-[22px] border px-3.5 text-[13px] font-medium transition',
        pressed
          ? 'border-sage-900 bg-sage-900 text-white'
          : 'border-sage-200 bg-white text-sage-700 hover:border-sage-300',
        FOCUS_RING,
        'focus-visible:ring-offset-2',
      )}
    >
      {Icon ? <Icon size={14} aria-hidden="true" /> : null}
      {children}
    </button>
  )
}

// Même apparence qu'une puce, avec la liste de choix du téléphone. La valeur vide retire le filtre.
function FilterSelect({ label, value, options, onChange }) {
  return (
    <div className="relative flex-none">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={clsx(
          'h-11 cursor-pointer appearance-none rounded-[22px] border pr-8 pl-3.5 text-[13px] font-medium transition',
          value
            ? 'border-sage-900 bg-sage-900 text-white'
            : 'border-sage-200 bg-white text-sage-700 hover:border-sage-300',
          FOCUS_RING,
          'focus-visible:ring-offset-2',
        )}
      >
        <option value="">{label}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={14}
        aria-hidden="true"
        className={clsx('pointer-events-none absolute top-1/2 right-3 -translate-y-1/2', value ? 'text-white' : 'text-sage-700')}
      />
    </div>
  )
}

// Rangée défilante : protéine, type de plat, les filtres disponibles (`filterIds`), puis le tri « Les plus faites »
export default function FolderFilters({
  filterIds,
  active,
  onToggle,
  protein,
  onProteinChange,
  dishType,
  onDishTypeChange,
  popular,
  onTogglePopular,
}) {
  return (
    <div role="group" aria-label="Filtres" className="flex gap-2 overflow-x-auto px-4 pt-3 pb-1 whitespace-nowrap">
      <FilterSelect label="Protéine" value={protein} options={PROTEIN_CATEGORIES} onChange={onProteinChange} />
      <FilterSelect label="Type de plat" value={dishType} options={DISH_TYPES} onChange={onDishTypeChange} />
      {filterIds.map((id) => (
        <FilterChip key={id} pressed={active.has(id)} onClick={() => onToggle(id)} icon={FILTER_CHIPS[id].icon}>
          {FILTER_CHIPS[id].label}
        </FilterChip>
      ))}
      <FilterChip pressed={popular} onClick={onTogglePopular}>
        Les plus faites
      </FilterChip>
    </div>
  )
}
