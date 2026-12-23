import { PencilLine, Plus } from 'lucide-react'
import { getItemLabel, splitItems } from '../../lib/mealPlan'
import RecipeThumb from './RecipeThumb'

const MAX_VISIBLE_RECIPES = 3

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta-700 focus-visible:ring-offset-2'

// Une ligne Midi ou Soir dans la carte du jour : toute la ligne ouvre le créneau
export default function MealCell({ slotLabel, items, label, onOpen }) {
  const { recipes, notes } = splitItems(items)
  const visibleRecipes = recipes.slice(0, MAX_VISIBLE_RECIPES)
  const hiddenCount = recipes.length - visibleRecipes.length
  const empty = items.length === 0
  const summary = [...recipes, ...notes].map(getItemLabel).join(', ')

  return (
    <button
      type="button"
      aria-label={empty ? `Ajouter un repas, ${label}` : `${label} : ${summary}`}
      onClick={onOpen}
      className={`grid min-h-11 w-full grid-cols-[44px_minmax(0,1fr)] items-start gap-2 rounded-md border-t border-sage-100 py-1.5 text-left text-sage-900 transition hover:bg-sage-50 ${focusRing}`}
    >
      <span aria-hidden="true" className="pt-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-sage-500">
        {slotLabel}
      </span>

      <span className="flex min-w-0 flex-col gap-1.5">
        {visibleRecipes.map((item) => (
          <span key={item.id} className="flex min-w-0 items-center gap-2.5">
            <RecipeThumb recipe={item.recipe} iconSize={16} className="size-9 rounded-[9px]" />
            <span className="min-w-0 break-words text-sm/[19px] font-medium">{getItemLabel(item)}</span>
          </span>
        ))}

        {hiddenCount > 0 ? (
          <span className="pl-[46px] text-sm/[19px] font-medium text-sage-500">+{hiddenCount} autre{hiddenCount > 1 ? 's' : ''}</span>
        ) : null}

        {notes.map((item) => (
          <span key={item.id} className="flex min-w-0 items-start gap-1.5 text-sm/[19px] text-amber-900">
            <PencilLine size={14} aria-hidden="true" className="mt-0.5 flex-none text-amber-700" />
            <span className="min-w-0 whitespace-pre-line break-words">{item.note}</span>
          </span>
        ))}

        {empty ? (
          <span className="flex items-center gap-1 pt-0.5 text-sm font-medium text-terracotta-700">
            <Plus size={16} aria-hidden="true" />
            Ajouter
          </span>
        ) : null}
      </span>
    </button>
  )
}
