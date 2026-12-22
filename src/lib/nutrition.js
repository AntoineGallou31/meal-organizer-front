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

// Lignes sans aliment ou sans poids : elles empêchent d'enregistrer
export const isBlockingLine = (line) => line.issue === 'food' || line.issue === 'grams'

export const countEstimatedLines = (lines = []) =>
  lines.filter((line) => line.status !== 'ignored' && line.gramsSource === 'estimated').length

// Corrections déjà enregistrées avec la recette, { texte de l'ingrédient: correction }
export function getSavedCorrections(recipe) {
  return Object.fromEntries(
    (recipe?.ingredientsAnalysis ?? [])
      .filter((line) => line.matchMethod === 'manual')
      .map(({ rawText, status, foodId, foodName, grams }) => [
        rawText,
        status === 'ignored' ? { ignored: true } : { foodId, foodName, grams },
      ]),
  )
}

// Seulement les corrections des lignes encore présentes, au format de l'API
export function toCorrectionList(corrections, ingredients) {
  return Object.entries(corrections)
    .filter(([rawText]) => ingredients.includes(rawText))
    .map(([rawText, { ignored, foodId, grams }]) => (ignored ? { rawText, ignored: true } : { rawText, foodId, grams }))
}
