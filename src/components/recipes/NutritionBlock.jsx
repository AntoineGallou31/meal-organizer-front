import { AlertTriangle } from 'lucide-react'
import { countEstimatedLines, getMissingNutritionIngredients, getNutritionPerServing } from '../../lib/nutrition'
import { Block, BlockTitle } from '../ui'
import MicronutrientsPanel from './MicronutrientsPanel'

export default function NutritionBlock({ recipe }) {
  if (!recipe?.nutrition) return null

  const values = getNutritionPerServing(recipe)
  const missing = getMissingNutritionIngredients(recipe)
  const estimated = countEstimatedLines(recipe.ingredientsAnalysis)

  return (
    <>
      <BlockTitle>Nutrition par portion</BlockTitle>
      <Block className="mb-4 rounded-2xl bg-white">
        {values ? (
          <dl className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-5">
            {values.map(({ key, label, value }) => (
              <div key={key}>
                <dt className="text-xs text-sage-700">{label}</dt>
                <dd className="text-base font-semibold text-sage-900">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-sage-700">Indiquez le nombre de portions pour voir ces valeurs.</p>
        )}

        {values && estimated > 0 ? (
          <p className="mt-4 text-xs text-sage-700">
            Poids moyens utilisés pour {estimated} ingrédient{estimated > 1 ? 's' : ''} sans grammes.
          </p>
        ) : null}

        <MicronutrientsPanel recipe={recipe} />

        {values && missing.length > 0 ? (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle size={16} aria-hidden="true" className="shrink-0" /> Calcul partiel
            </div>
            <p className="mt-1">Ces ingrédients ne sont pas comptés :</p>
            <ul className="mt-1 list-disc pl-5">
              {missing.map(({ position, text, reason }) => (
                <li key={position}>
                  {text} ({reason})
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Block>
    </>
  )
}
