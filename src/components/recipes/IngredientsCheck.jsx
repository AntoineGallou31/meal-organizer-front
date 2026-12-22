import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, LoaderCircle } from 'lucide-react'
import useDebouncedValue from '../../hooks/useDebouncedValue'
import { api } from '../../lib/api'
import { Block, BlockTitle, Button } from '../ui'
import NutritionBlock from './NutritionBlock'

const ISSUES = {
  food: { label: 'Aliment non reconnu', className: 'bg-red-100 text-red-800' },
  grams: { label: 'Poids à indiquer', className: 'bg-red-100 text-red-800' },
  uncertain: { label: 'Aliment à vérifier', className: 'bg-amber-100 text-amber-900' },
}

const SOURCES = {
  written: { label: 'Poids écrit', className: 'bg-cream-100 text-sage-700' },
  estimated: { label: 'Poids estimé', className: 'bg-cream-100 text-sage-700' },
  manual: { label: 'Poids corrigé', className: 'bg-cream-100 text-sage-700' },
}

function FoodSearch({ rawText, onSelect }) {
  const [search, setSearch] = useState('')
  const term = useDebouncedValue(search.trim(), 300)
  const foodsQuery = useQuery({
    queryKey: ['foods', term],
    queryFn: () => api.searchFoods(term),
    enabled: term.length >= 2,
  })
  const foods = term.length >= 2 ? foodsQuery.data : null

  return (
    <div className="mt-2">
      <input
        type="search"
        aria-label={`Chercher un aliment pour ${rawText}`}
        placeholder="Chercher un aliment"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
        className="w-full rounded-xl border border-cream-200 bg-white px-3 py-2 text-sm outline-none focus:border-sage-400 focus:ring-2 focus:ring-sage-200"
      />
      {foodsQuery.isError ? <p className="mt-1 text-xs text-red-800">Recherche impossible. Réessayez.</p> : null}
      {foods?.length === 0 ? <p className="mt-1 text-xs text-sage-700">Aucun aliment trouvé.</p> : null}
      {foods?.length ? (
        <ul className="mt-1 max-h-56 overflow-y-auto rounded-xl border border-cream-200">
          {foods.map((food) => (
            <li key={food.id} className="border-b border-cream-100 last:border-b-0">
              <button
                type="button"
                onClick={() => onSelect(food)}
                className="w-full px-3 py-2 text-left text-sm text-sage-900 active:bg-cream-100"
              >
                {food.name}
                {food.per100g?.kcal != null ? (
                  <span className="text-xs text-sage-700"> ({Math.round(food.per100g.kcal)} kcal pour 100 g)</span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

function IngredientLine({ line, correction, onCorrect }) {
  const [isSearching, setIsSearching] = useState(line.issue === 'food')
  const food = correction?.foodId
    ? { id: correction.foodId, name: correction.foodName ?? line.foodName }
    : line.foodId
      ? { id: line.foodId, name: line.foodName }
      : null
  const grams = correction && 'grams' in correction ? correction.grams : line.grams
  const badge = ISSUES[line.issue] ?? SOURCES[line.gramsSource]

  return (
    <li className="border-b border-cream-100 py-3 last:border-b-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-sage-900">{line.rawText}</span>
        {badge ? (
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badge.className}`}>{badge.label}</span>
        ) : null}
      </div>
      <p className="mt-0.5 text-xs text-sage-700">
        {food ? food.name : 'Aucun aliment choisi'}
        {line.kcal != null ? ` · ${line.kcal} kcal au total` : ''}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        {food ? (
          <label className="flex items-center gap-1 text-sm text-sage-800">
            <input
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              aria-label={`Poids en grammes de ${line.rawText}`}
              value={grams ?? ''}
              onChange={(event) =>
                onCorrect({
                  foodId: food.id,
                  foodName: food.name,
                  grams: event.target.value === '' ? null : Number(event.target.value),
                })
              }
              className="w-24 rounded-xl border border-cream-200 bg-white px-3 py-2 text-sm outline-none focus:border-sage-400 focus:ring-2 focus:ring-sage-200"
            />
            g
          </label>
        ) : null}
        {line.issue === 'uncertain' ? (
          <Button tonal small onClick={() => onCorrect({ foodId: food.id, foodName: food.name, grams })}>
            C'est le bon
          </Button>
        ) : null}
        <Button tonal small onClick={() => setIsSearching((open) => !open)} aria-expanded={isSearching}>
          {food ? "Changer l'aliment" : 'Choisir un aliment'}
        </Button>
        <Button clear small onClick={() => onCorrect({ ignored: true })}>
          Ne pas compter
        </Button>
      </div>

      {isSearching ? (
        <FoodSearch
          rawText={line.rawText}
          onSelect={(selected) => {
            setIsSearching(false)
            // Le poids écrit dans le texte est relu par l'API avec le nouvel aliment
            onCorrect({
              foodId: selected.id,
              foodName: selected.name,
              ...(line.gramsSource === 'manual' || correction?.grams != null ? { grams } : {}),
            })
          }}
        />
      ) : null}
    </li>
  )
}

// Détail du calcul : l'aliment et le poids retenus pour chaque ingrédient, à corriger sur place
export default function IngredientsCheck({ analysis, corrections, onChange }) {
  const { status, data, error, retry } = analysis
  const [showAll, setShowAll] = useState(false)
  if (status === 'empty') return null

  const lines = data?.ingredientsAnalysis ?? []
  const counted = lines.filter((line) => line.status !== 'ignored')
  const ignored = lines.filter((line) => line.status === 'ignored')
  const toCheck = counted.filter((line) => line.issue)
  const others = counted.filter((line) => !line.issue)

  const correct = (rawText, correction) => {
    const next = { ...corrections }
    if (correction) next[rawText] = correction
    else delete next[rawText]
    onChange(next)
  }
  const renderLines = (items) => (
    <ul>
      {items.map((line) => (
        <IngredientLine
          key={`${line.position}-${line.rawText}`}
          line={line}
          correction={corrections[line.rawText]}
          onCorrect={(correction) => correct(line.rawText, correction)}
        />
      ))}
    </ul>
  )

  return (
    <>
      {data ? <NutritionBlock recipe={{ nutrition: data.nutrition }} /> : null}

      {data?.alerts?.length ? (
        <Block className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle size={16} aria-hidden="true" className="shrink-0" /> Résultat à contrôler
          </p>
          <ul className="mt-1 list-disc pl-5">
            {data.alerts.map((alert) => (
              <li key={alert}>{alert}</li>
            ))}
          </ul>
        </Block>
      ) : null}

      <BlockTitle>
        <span className="inline-flex items-center gap-2">
          Détail du calcul
          {status === 'loading' ? <LoaderCircle size={14} className="animate-spin" aria-label="Calcul en cours" /> : null}
        </span>
      </BlockTitle>
      <Block className="rounded-2xl bg-white px-4 py-2 ring-1 ring-cream-200">
        {status === 'error' ? (
          <div className="py-2 text-sm text-red-800">
            <p>Calcul impossible : {error?.message}</p>
            <Button tonal small className="mt-2" onClick={() => retry()}>
              Réessayer
            </Button>
          </div>
        ) : null}

        {toCheck.length ? renderLines(toCheck) : null}
        {counted.length && !toCheck.length ? (
          <p className="py-2 text-sm text-sage-800">Tous les ingrédients ont un aliment et un poids.</p>
        ) : null}

        {others.length ? (
          <>
            <Button clear small className="w-full" onClick={() => setShowAll((open) => !open)} aria-expanded={showAll}>
              {showAll ? 'Masquer' : 'Voir'} les {others.length} ingrédient{others.length > 1 ? 's' : ''} calculé
              {others.length > 1 ? 's' : ''}
            </Button>
            {showAll ? renderLines(others) : null}
          </>
        ) : null}

        {ignored.length ? (
          <div className="border-t border-cream-100 py-2 text-xs text-sage-700">
            <p>Non comptés :</p>
            <ul>
              {ignored.map((line) => (
                <li key={`${line.position}-${line.rawText}`}>
                  {line.rawText}
                  {corrections[line.rawText]?.ignored ? (
                    <button
                      type="button"
                      className="ml-2 font-semibold underline"
                      onClick={() => correct(line.rawText, null)}
                    >
                      Compter
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Block>
    </>
  )
}
