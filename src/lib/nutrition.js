const NUTRIENTS = [
  { key: 'kcal', label: 'Calories', unit: 'kcal' },
  { key: 'proteins_g', label: 'Protéines', unit: 'g' },
  { key: 'carbs_g', label: 'Glucides', unit: 'g' },
  { key: 'fat_g', label: 'Lipides', unit: 'g' },
  { key: 'fibers_g', label: 'Fibres', unit: 'g' },
]

// Valeurs par portion, arrondies à l'unité ; null si elles ne sont pas calculées
export function getNutritionPerServing(recipe) {
  const values = recipe?.nutrition?.per_serving
  if (!values) return null
  return NUTRIENTS.filter(({ key }) => Number.isFinite(values[key])).map(({ key, label, unit }) => ({
    key,
    label,
    value: `${Math.round(values[key])} ${unit}`,
  }))
}

// Ingrédients absents du calcul. Le sel, les épices et les ingrédients facultatifs, volontairement
// laissés de côté par l'API (`ignored`), n'en font pas partie.
export function getMissingNutritionIngredients(recipe) {
  return (recipe?.ingredientsAnalysis ?? [])
    .filter((line) => line.status !== 'ignored' && (!line.foodId || line.grams == null))
    .map((line) => ({
      position: line.position,
      text: line.rawText,
      reason: line.foodId ? 'quantité inconnue' : 'non reconnu',
    }))
}
