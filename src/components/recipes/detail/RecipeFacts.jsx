import { useId, useState } from 'react'
import clsx from 'clsx'
import { ChevronDown } from 'lucide-react'
import { getDishTypeLabel } from '../../../lib/dishType'
import { getProteinLabel } from '../../../lib/protein'
import { formatSeasonRange, getSeasonMonths } from '../../../lib/recipeDetail'
import { getCurrentMonth } from '../../../lib/seasonality'

function FactCard({ label, value, muted = false, valueClassName }) {
  return (
    <div className="min-w-0 rounded-xl border border-sage-200 px-2 py-[7px]">
      <p className="text-[10px] font-semibold tracking-[0.05em] text-sage-500 uppercase">{label}</p>
      <p className={clsx('mt-0.5 text-xs/4 font-semibold break-words hyphens-auto', muted ? 'text-sage-500' : 'text-sage-900', valueClassName)}>
        {value}
      </p>
    </div>
  )
}

function getGlutenLabel(containsGluten) {
  if (containsGluten === true) return 'Avec gluten'
  if (containsGluten === false) return 'Sans gluten'
  return null
}

// Type, protéine, gluten et saison en quatre petites cartes ; la carte Saison ouvre le détail des mois
export default function RecipeFacts({ recipe }) {
  const [seasonOpen, setSeasonOpen] = useState(false)
  const panelId = useId()

  const months = getSeasonMonths(recipe)
  const range = formatSeasonRange(months)
  const current = getCurrentMonth()
  const inSeasonCount = months.filter((month) => month.inSeason).length
  const isInSeasonNow = months.some((month) => month.inSeason && month.number === current.number)

  const dishType = getDishTypeLabel(recipe.dishType)
  const protein = getProteinLabel(recipe.proteinCategory)
  const gluten = getGlutenLabel(recipe.containsGluten)

  let seasonValue = 'Non renseignée'
  if (inSeasonCount === 12) seasonValue = "Toute l'année"
  else if (inSeasonCount > 0) seasonValue = isInSeasonNow ? 'De saison' : 'Hors saison'

  return (
    <section aria-label="En bref" className="bg-white px-[18px] pb-[18px]">
      <div className="grid grid-cols-4 gap-1.5">
        <FactCard label="Type" value={dishType ?? 'Non renseigné'} muted={!dishType} />
        <FactCard label="Protéine" value={protein ?? 'Aucune'} muted={!protein} />
        <FactCard label="Gluten" value={gluten ?? 'Non renseigné'} muted={!gluten} />
        <button
          type="button"
          aria-expanded={seasonOpen}
          aria-controls={panelId}
          disabled={inSeasonCount === 0}
          onClick={() => setSeasonOpen((open) => !open)}
          className={clsx(
            'min-w-0 rounded-xl border px-2 py-[7px] text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta-700',
            seasonOpen ? 'border-lime-400 bg-lime-50' : 'border-sage-200 bg-white',
          )}
        >
          <span className="flex items-center justify-between text-[10px] font-semibold tracking-[0.05em] text-sage-500 uppercase">
            Saison
            {inSeasonCount > 0 ? (
              <ChevronDown
                size={12}
                strokeWidth={2.4}
                aria-hidden="true"
                className={clsx('transition-transform', seasonOpen && 'rotate-180')}
              />
            ) : null}
          </span>
          <span
            className={clsx(
              'mt-0.5 block text-xs/4 font-semibold break-words hyphens-auto',
              isInSeasonNow || inSeasonCount === 12 ? 'text-lime-800' : 'text-sage-500',
            )}
          >
            {seasonValue}
          </span>
        </button>
      </div>

      {seasonOpen && range ? (
        <div id={panelId} className="mt-2 rounded-[14px] border border-lime-200 bg-lime-50 p-3">
          <p className="text-[13px] font-semibold text-lime-900">De saison {range}</p>
          <p className="mt-0.5 text-xs text-lime-700">
            {inSeasonCount} mois sur 12 · {isInSeasonNow ? "c'est" : "ce n'est pas"} la saison en{' '}
            {current.label.toLowerCase()}
          </p>
          <ul className="mt-2.5 grid grid-cols-6 gap-[5px]">
            {months.map((month) => {
              const isCurrent = month.number === current.number
              return (
                <li
                  key={month.id}
                  aria-current={isCurrent ? 'date' : undefined}
                  className={clsx(
                    'flex h-[30px] items-center justify-center rounded-lg text-xs',
                    month.inSeason ? 'bg-lime-700 text-white' : 'bg-white text-sage-500',
                    isCurrent ? 'font-bold outline-2 outline-offset-1 outline-terracotta-700' : 'font-medium',
                  )}
                >
                  <span className="sr-only">
                    {month.label}, {month.inSeason ? 'de saison' : 'hors saison'}
                  </span>
                  <span aria-hidden="true">{SHORT_MONTHS[month.number - 1]}</span>
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}

      {recipe.containsGluten && recipe.glutenFreeVariant ? (
        <p className="mt-2.5 text-xs/4 text-sage-500">
          <span className="font-semibold text-sage-700">Sans gluten :</span> {recipe.glutenFreeVariant}
        </p>
      ) : null}
    </section>
  )
}

const SHORT_MONTHS = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.']
