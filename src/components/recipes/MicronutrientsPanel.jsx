import { ChevronDown } from 'lucide-react'
import { getMicronutrientsPerServing } from '../../lib/nutrition'

export default function MicronutrientsPanel({ recipe }) {
  const values = getMicronutrientsPerServing(recipe)
  if (!values?.length) return null

  const hasIncomplete = values.some((value) => value.isIncomplete && !value.isMissing)

  return (
    <details className="group mt-4 border-t border-slate-200 pt-1">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold text-sage-900 [&::-webkit-details-marker]:hidden">
        Minéraux et vitamines
        <ChevronDown size={18} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180" />
      </summary>

      <table className="mt-1 w-full text-sm">
        <thead className="text-xs text-sage-700">
          <tr>
            <th scope="col" className="pb-1 text-left font-normal">Par portion</th>
            <th scope="col" className="pb-1 text-right font-normal">Quantité</th>
            <th scope="col" className="pb-1 text-right font-normal">Apport conseillé par jour</th>
          </tr>
        </thead>
        <tbody>
          {values.map(({ key, label, amount, percent, isIncomplete, isMissing }) => (
            <tr key={key} className="border-t border-slate-100">
              <th scope="row" className="py-1.5 text-left font-normal text-sage-900">
                {label}
                {isIncomplete && !isMissing ? ' *' : ''}
              </th>
              {isMissing ? (
                <td colSpan={2} className="py-1.5 text-right text-sage-700">Donnée manquante</td>
              ) : (
                <>
                  <td className="py-1.5 text-right tabular-nums text-sage-900">{amount}</td>
                  <td className="py-1.5 text-right font-semibold tabular-nums text-sage-900">{percent} %</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-3 space-y-1 text-xs text-sage-700">
        {hasIncomplete ? <p>* Total incomplet : la teneur de certains ingrédients n'est pas connue.</p> : null}
        <p>Calculé sur les ingrédients crus. La cuisson détruit une partie des vitamines C et B9.</p>
      </div>
    </details>
  )
}
