import { Minus, Plus } from 'lucide-react'
import { scaleIngredientText } from '../../../lib/quantities'
import { formatGrams, splitIngredient } from '../../../lib/recipeDetail'

// Petite étiquette après le nom : poids moyen utilisé pour le calcul, ou ingrédient non compté
function getTag(line, ratio) {
  if (!line) return null
  const isUncounted = line.status === 'ignored' || !line.foodId || line.grams == null
  if (isUncounted) return 'non compté'
  if (line.gramsSource === 'estimated') return `~${formatGrams(line.grams * ratio)} g`
  return null
}

export default function IngredientsTab({ recipe, servings, onServingsChange, ratio }) {
  const ingredients = recipe.ingredients ?? []
  const analysis = new Map((recipe.ingredientsAnalysis ?? []).map((line) => [line.position, line]))
  const baseServings = Number(recipe.servings)
  const hasServings = Number.isFinite(baseServings) && baseServings > 0

  return (
    <section id="ingredients" role="tabpanel" aria-label="Ingrédients" className="px-[18px] pt-[18px]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-sage-900">Ingrédients</h2>
        {hasServings ? (
          <div className="flex items-center rounded-full border border-sage-200 bg-white">
            <button
              type="button"
              aria-label="Une portion de moins"
              disabled={servings <= 1}
              onClick={() => onServingsChange(servings - 1)}
              className="flex h-10 w-11 items-center justify-center rounded-l-full text-sage-700 transition hover:bg-sage-100 disabled:opacity-40"
            >
              <Minus size={18} aria-hidden="true" />
            </button>
            <span aria-live="polite" className="min-w-[84px] text-center text-sm font-semibold text-sage-900">
              {servings} portion{servings > 1 ? 's' : ''}
            </span>
            <button
              type="button"
              aria-label="Une portion de plus"
              onClick={() => onServingsChange(servings + 1)}
              className="flex h-10 w-11 items-center justify-center rounded-r-full text-sage-700 transition hover:bg-sage-100"
            >
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>

      <ul className="mt-3 rounded-[18px] border border-sage-200 bg-white px-3.5 py-1">
        {ingredients.map((ingredient, index) => {
          const { quantity, name } = splitIngredient(scaleIngredientText(ingredient, ratio))
          // Sans quantité (« Sel, poivre »), rien à préciser
          const tag = quantity ? getTag(analysis.get(index), ratio) : null
          return (
            <li
              key={`${ingredient}-${index}`}
              className="grid grid-cols-[74px_minmax(0,1fr)] items-baseline gap-2.5 border-b border-sage-100 py-[11px] last:border-b-0"
            >
              <span className="text-right text-sm font-semibold text-sage-900">{quantity}</span>
              <span className="text-sm/[19px] text-sage-900">
                {name}{' '}
                {tag ? (
                  <span className="rounded-lg bg-sage-100 px-1.5 py-px text-[11px] whitespace-nowrap text-sage-500">
                    {tag}
                  </span>
                ) : null}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
