import { Timer } from 'lucide-react'
import { getStepChips } from '../../../lib/recipeDetail'
import { addQuantitiesToSteps } from '../../../lib/stepQuantities'

export default function StepsTab({ recipe, ratio }) {
  const steps = recipe.steps ?? []
  const renderedSteps = addQuantitiesToSteps(steps, recipe.ingredients, ratio)

  return (
    <section id="preparation" role="tabpanel" aria-label="Préparation" className="px-[18px] pt-[18px]">
      <h2 className="mb-3 text-lg font-semibold text-sage-900">Préparation</h2>
      <ol className="flex flex-col gap-2">
        {renderedSteps.map((parts, index) => {
          const chips = getStepChips(steps[index])
          return (
            <li
              key={index}
              className="grid grid-cols-[28px_minmax(0,1fr)] gap-3 rounded-2xl border border-sage-200 bg-white p-3.5"
            >
              <span
                aria-hidden="true"
                className="flex size-7 items-center justify-center rounded-full bg-terracotta-100 text-[13px] font-bold text-terracotta-700"
              >
                {index + 1}
              </span>
              <div className="min-w-0">
                <p className="text-[15px]/[22px] text-sage-900">
                  <span className="sr-only">Étape {index + 1} : </span>
                  {parts.map((part, partIndex) =>
                    part.quantity ? (
                      <span key={partIndex} className="font-semibold text-terracotta-700">
                        {' '}({part.quantity.replace(/ /g, '\u00a0')})
                      </span>
                    ) : (
                      part.text
                    ),
                  )}
                </p>
                {chips.length > 0 ? (
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {chips.map((chip) => (
                      <li
                        key={chip}
                        className="inline-flex items-center gap-1 rounded-[10px] bg-sage-100 px-[9px] py-[3px] text-xs font-semibold text-sage-700"
                      >
                        <Timer size={12} strokeWidth={2.4} aria-hidden="true" />
                        {chip}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
