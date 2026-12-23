import { useId, useState } from 'react'
import clsx from 'clsx'
import { ChevronDown } from 'lucide-react'
import { countEstimatedLines, getMicronutrientsPerServing, getMissingNutritionIngredients } from '../../../lib/nutrition'
import { formatGrams, shortFoodName } from '../../../lib/recipeDetail'

const formatGramsValue = (value) => `${formatGrams(value)} g`

// Part des calories apportée par chaque macronutriment (4, 4 et 9 kcal par gramme)
function getMacroShares(values) {
  const energy = {
    proteins: (values.proteins_g ?? 0) * 4,
    carbs: (values.carbs_g ?? 0) * 4,
    fat: (values.fat_g ?? 0) * 9,
  }
  const total = energy.proteins + energy.carbs + energy.fat
  if (!total) return null
  return Object.fromEntries(Object.entries(energy).map(([key, value]) => [key, Math.round((value / total) * 100)]))
}

function getCoverageText(recipe, missing) {
  if (missing.length > 0) {
    return `Ces ingrédients ne sont pas comptés : ${missing.map((line) => line.text).join(', ')}.`
  }
  const estimatedLines = (recipe.ingredientsAnalysis ?? []).filter(
    (line) => line.status !== 'ignored' && line.gramsSource === 'estimated',
  )
  const estimated = countEstimatedLines(recipe.ingredientsAnalysis)
  if (!estimated) return 'Tous les ingrédients sont comptés.'
  const names = estimatedLines.map((line) => shortFoodName(line.foodName)).join(', ')
  return `Tous les ingrédients sont comptés, dont ${estimated} avec un poids moyen (${names}).`
}

function barColor(percent) {
  if (percent >= 30) return 'bg-green-700'
  if (percent >= 15) return 'bg-lime-600'
  return 'bg-slate-400'
}

function Micronutrients({ recipe }) {
  const values = getMicronutrientsPerServing(recipe)
  if (!values?.length) return null
  // Du plus fort au plus faible apport, les données manquantes à la fin
  const rank = (value) => (value.isMissing ? -1 : value.percent)
  const sorted = [...values].sort((a, b) => rank(b) - rank(a))
  const hasIncomplete = values.some((value) => value.isIncomplete && !value.isMissing)

  return (
    <div className="mt-2.5 rounded-[18px] border border-sage-200 bg-white p-4">
      <h3 className="text-[15px] font-semibold text-sage-900">Minéraux et vitamines</h3>
      <p className="mt-0.5 text-xs text-sage-500">En % de l'apport conseillé par jour</p>
      <ul className="mt-3 flex flex-col gap-[9px]">
        {sorted.map(({ key, label, amount, percent, isIncomplete, isMissing }) => (
          <li key={key} className="grid grid-cols-[92px_minmax(0,1fr)_104px] items-center gap-2 text-[13px] text-sage-900">
            <span>
              {label}
              {isIncomplete && !isMissing ? ' *' : ''}
            </span>
            <span aria-hidden="true" className="h-2 overflow-hidden rounded bg-sage-100">
              {isMissing ? null : (
                <span className={clsx('block h-2 rounded', barColor(percent))} style={{ width: `${Math.min(percent, 100)}%` }} />
              )}
            </span>
            {isMissing ? (
              <span className="text-right text-[11px] text-sage-500">Donnée manquante</span>
            ) : (
              <span className="text-right whitespace-nowrap tabular-nums">
                <b className="font-semibold">{percent} %</b> <span className="text-[11px] text-sage-500">{amount}</span>
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px]/[15px] text-sage-500">
        {hasIncomplete ? "* Total incomplet : la teneur de certains ingrédients n'est pas connue. " : ''}
        Calculé sur les ingrédients crus : la cuisson détruit une partie des vitamines C et B9. Affiché seulement pour les
        plats.
      </p>
    </div>
  )
}

const MACRO_COLUMNS = [
  { key: 'proteins_g', label: 'Prot.', name: 'Protéines', dot: 'bg-terracotta-700' },
  { key: 'carbs_g', label: 'Gluc.', name: 'Glucides', dot: 'bg-amber-500' },
  { key: 'fat_g', label: 'Lip.', name: 'Lipides', dot: 'bg-sage-500' },
  { key: 'fibers_g', label: 'Fib.', name: 'Fibres', dot: null },
]

const ROW_GRID = 'grid grid-cols-[minmax(0,1fr)_repeat(4,38px)] items-start gap-x-1.5'

// « 46,8 » sous 10 g, sinon arrondi au gramme ; « — » si inconnu
function formatMacro(value) {
  if (!Number.isFinite(value)) return '—'
  if (value > 0 && value < 0.1) return '< 0,1'
  return formatGrams(value)
}

function CalculationDetail({ recipe }) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const lines = recipe.ingredientsAnalysis ?? []
  if (!lines.length) return null

  const servings = Number(recipe.servings)
  const total = recipe.nutrition?.total
  const perServing = recipe.nutrition?.per_serving

  return (
    <div className="mt-2.5 rounded-2xl border border-sage-200 bg-white px-3.5">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-12 w-full items-center justify-between text-left text-sm font-medium text-sage-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta-700"
      >
        Détail du calcul par ingrédient
        <ChevronDown size={18} aria-hidden="true" className={clsx('transition-transform', open && 'rotate-180')} />
      </button>

      {open ? (
        <div id={panelId} className="border-t border-sage-100 pt-1 pb-3">
          <p className="mt-2 mb-2 text-xs text-sage-500">
            En grammes, pour la recette entière{servings > 0 ? ` (${servings} portions)` : ''}, d'après la table Ciqual
          </p>
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className={clsx(ROW_GRID, 'border-b border-sage-200 pb-1.5')}>
                <th scope="col" className="text-[11px] font-normal text-sage-500">Ingrédient</th>
                {MACRO_COLUMNS.map((column) => (
                  <th key={column.key} scope="col" className="text-right text-[11px] font-normal text-sage-500">
                    <span className="inline-flex items-center gap-1">
                      {column.dot ? <span aria-hidden="true" className={clsx('size-[6px] rounded-full', column.dot)} /> : null}
                      <abbr title={column.name} className="no-underline">{column.label}</abbr>
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => {
                const counted = line.status !== 'ignored' && line.foodId && line.grams != null
                let food = 'Non compté'
                if (line.status !== 'ignored' && !line.foodId) food = 'Non reconnu'
                else if (counted) {
                  const grams =
                    line.gramsSource === 'estimated'
                      ? `≈ ${formatGramsValue(line.grams)}, estimé`
                      : formatGramsValue(line.grams)
                  food = `${line.foodName} · ${grams}`
                }
                return (
                  <tr key={line.position} className={clsx(ROW_GRID, 'border-b border-sage-100 py-[9px]')}>
                    <th scope="row" className="min-w-0 font-normal">
                      <span className={clsx('block text-[13px]/[18px] font-medium', counted ? 'text-sage-900' : 'text-sage-500')}>
                        {line.rawText}
                      </span>
                      <span className="mt-px block text-[11px]/[15px] text-sage-500">{food}</span>
                    </th>
                    {MACRO_COLUMNS.map((column) => (
                      <td
                        key={column.key}
                        className={clsx(
                          'pt-px text-right text-[13px] tabular-nums',
                          counted ? 'font-semibold text-sage-900' : 'text-sage-500',
                        )}
                      >
                        {counted ? formatMacro(line.nutrients?.[column.key]) : '—'}
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
            {total ? (
              <tfoot>
                <tr className={clsx(ROW_GRID, 'pt-2.5')}>
                  <th scope="row" className="text-[13px] font-semibold text-sage-900">Total</th>
                  {MACRO_COLUMNS.map((column) => (
                    <td key={column.key} className="text-right text-[13px] font-semibold text-sage-900 tabular-nums">
                      {formatMacro(total[column.key])}
                    </td>
                  ))}
                </tr>
                {servings > 0 && perServing ? (
                  <tr className={clsx(ROW_GRID, 'pt-1')}>
                    <th scope="row" className="text-[13px] font-normal text-sage-500">
                      ÷ {servings} = par portion
                    </th>
                    {MACRO_COLUMNS.map((column) => (
                      <td key={column.key} className="text-right text-[13px] text-sage-500 tabular-nums">
                        {formatMacro(perServing[column.key])}
                      </td>
                    ))}
                  </tr>
                ) : null}
              </tfoot>
            ) : null}
          </table>
        </div>
      ) : null}
    </div>
  )
}

export default function NutritionTab({ recipe }) {
  const values = recipe.nutrition?.per_serving
  const missing = getMissingNutritionIngredients(recipe)
  const shares = values ? getMacroShares(values) : null

  return (
    <section id="nutrition" role="tabpanel" aria-label="Nutrition" className="px-[18px] pt-[18px]">
      <h2 className="mb-3 text-lg font-semibold text-sage-900">Nutrition par portion</h2>

      {!values ? (
        <p className="rounded-[18px] border border-sage-200 bg-white p-4 text-sm text-sage-700">
          {recipe.nutrition
            ? 'Indiquez le nombre de portions pour voir ces valeurs.'
            : "La nutrition de cette recette n'est pas encore calculée."}
        </p>
      ) : (
        <>
          <div className="rounded-[18px] border border-sage-200 bg-white p-4">
            <div className="flex items-baseline justify-between gap-3">
              <p>
                <span className="text-[32px] font-bold tracking-[-0.02em] text-sage-900">{Math.round(values.kcal)}</span>{' '}
                <span className="text-sm text-sage-500">kcal</span>
              </p>
              {missing.length > 0 ? (
                <span className="rounded-[10px] bg-amber-100 px-[9px] py-0.5 text-xs font-semibold text-amber-800">
                  Calcul partiel
                </span>
              ) : (
                <span className="rounded-[10px] bg-green-100 px-[9px] py-0.5 text-xs font-semibold text-green-800">
                  Calcul complet
                </span>
              )}
            </div>

            {shares ? (
              <div
                role="img"
                aria-label={`Protéines ${shares.proteins} %, glucides ${shares.carbs} %, lipides ${shares.fat} % des calories`}
                className="mt-2.5 flex h-2.5 gap-0.5 overflow-hidden rounded-[5px]"
              >
                <span className="bg-terracotta-700" style={{ width: `${shares.proteins}%` }} />
                <span className="bg-amber-500" style={{ width: `${shares.carbs}%` }} />
                <span className="bg-sage-500" style={{ width: `${shares.fat}%` }} />
              </div>
            ) : null}

            <dl className="mt-3 grid grid-cols-4 gap-1.5">
              {[
                ['Protéines', values.proteins_g, 'bg-terracotta-700'],
                ['Glucides', values.carbs_g, 'bg-amber-500'],
                ['Lipides', values.fat_g, 'bg-sage-500'],
                ['Fibres', values.fibers_g, null],
              ].map(([label, value, dot]) => (
                <div key={label}>
                  <dt className="flex items-center gap-1 text-[11px] text-sage-500">
                    {dot ? <span aria-hidden="true" className={clsx('size-[7px] rounded-full', dot)} /> : null}
                    {label}
                  </dt>
                  <dd className="mt-0.5 text-base font-semibold text-sage-900">
                    {Number.isFinite(value) ? `${Math.round(value)} g` : '—'}
                  </dd>
                </div>
              ))}
            </dl>

            <p className="mt-3 text-xs/[17px] text-sage-500">
              {[
                Number.isFinite(values.salt_g) ? `Sel ${formatGramsValue(values.salt_g)}` : null,
                Number.isFinite(values.sugars_g) ? `sucres ${Math.round(values.sugars_g)} g` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              {Number.isFinite(values.salt_g) || Number.isFinite(values.sugars_g) ? '. ' : ''}
              {getCoverageText(recipe, missing)}
            </p>
          </div>

          <Micronutrients recipe={recipe} />
        </>
      )}

      <CalculationDetail recipe={recipe} />
    </section>
  )
}
