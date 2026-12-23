import clsx from 'clsx'
import { PencilLine, Plus } from 'lucide-react'
import { getItemLabel, splitItems } from '../../lib/mealPlan'
import RecipeThumb from './RecipeThumb'

const MAX_VISIBLE_RECIPES = 3

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta-700 focus-visible:ring-offset-2 focus-visible:ring-offset-sage-50'

export default function MealCell({ items, label, onOpen }) {
  if (items.length === 0) {
    return (
      <button
        type="button"
        aria-label={`Ajouter un repas, ${label}`}
        onClick={onOpen}
        className={`flex min-h-14 w-full items-center justify-center rounded-xl border-[1.5px] border-dashed border-sage-300 bg-transparent text-sage-500 transition hover:border-sage-500 hover:bg-white/60 ${focusRing}`}
      >
        <Plus size={18} aria-hidden="true" />
      </button>
    )
  }

  const { recipes, notes } = splitItems(items)
  const visibleRecipes = recipes.slice(0, MAX_VISIBLE_RECIPES)
  const hiddenCount = recipes.length - visibleRecipes.length
  const summary = [...recipes, ...notes].map(getItemLabel).join(', ')
  // Seulement des notes : la case entière prend la couleur de la note, sans cadre dans le cadre
  const notesOnly = recipes.length === 0

  return (
    <button
      type="button"
      aria-label={`${label} : ${summary}`}
      onClick={onOpen}
      className={clsx(
        'flex min-h-14 w-full min-w-0 flex-col justify-center gap-1 rounded-xl border p-1 text-left shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition',
        notesOnly
          ? 'border-amber-200 bg-amber-100 text-amber-900 hover:border-amber-300'
          : 'border-sage-200 bg-white text-sage-900 hover:border-sage-300',
        focusRing,
      )}
    >
      {visibleRecipes.map((item) => (
        // Vignette flottante : le titre repasse dessous dès la 2e ligne et garde toute la largeur
        <span key={item.id} className="flow-root min-w-0 break-words hyphens-auto px-0.5 py-0.5 text-sm/[18px] font-medium">
          <RecipeThumb
            recipe={item.recipe}
            iconSize={12}
            iconStrokeWidth={2.2}
            className="float-left mr-1.5 size-[18px] rounded-[5px]"
          />
          {getItemLabel(item)}
        </span>
      ))}

      {hiddenCount > 0 ? (
        <span className="px-0.5 text-sm/[18px] font-medium text-sage-500">+{hiddenCount}</span>
      ) : null}

      {notes.map((item) => (
        <span
          key={item.id}
          className={clsx(
            'flex min-w-0 items-start gap-1 rounded-lg text-amber-900',
            notesOnly ? 'px-0.5 py-0.5' : 'bg-amber-100 px-1.5 py-1',
          )}
        >
          <PencilLine size={13} aria-hidden="true" className="mt-[3px] flex-none" />
          <span className="min-w-0 whitespace-pre-line break-words hyphens-auto text-sm/[18px]">{item.note}</span>
        </span>
      ))}
    </button>
  )
}
