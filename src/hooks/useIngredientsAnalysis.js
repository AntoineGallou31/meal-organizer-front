import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { isBlockingLine, toCorrectionList } from '../lib/nutrition'
import useDebouncedValue from './useDebouncedValue'

// Calcul nutritionnel pendant la saisie, sans rien enregistrer.
// `status` : 'ready' quand toutes les lignes sont calculées, 'blocked' s'il en reste à
// corriger, 'loading' tant que le calcul ne correspond pas à la saisie, 'error' ou 'empty'.
export function useIngredientsAnalysis({ ingredients, servings, corrections, isMeal }) {
  const key = JSON.stringify({
    ingredients,
    servings,
    isMeal,
    ingredientCorrections: toCorrectionList(corrections, ingredients),
  })
  const analyzedKey = useDebouncedValue(key, 700)
  const query = useQuery({
    queryKey: ['ingredients-analysis', analyzedKey],
    queryFn: () => api.analyzeIngredients(JSON.parse(analyzedKey)),
    enabled: JSON.parse(analyzedKey).ingredients.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })

  let status = 'ready'
  if (!ingredients.length) status = 'empty'
  else if (query.isError && key === analyzedKey) status = 'error'
  else if (key !== analyzedKey || !query.data || query.isPlaceholderData) status = 'loading'
  else if (query.data.ingredientsAnalysis.some(isBlockingLine)) status = 'blocked'

  return { status, data: ingredients.length ? query.data : null, error: query.error, retry: query.refetch }
}
