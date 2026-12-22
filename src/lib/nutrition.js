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

// Minéraux et vitamines, avec les apports de référence par jour pour un adulte
// (règlement UE 1169/2011, annexe XIII)
const MICRONUTRIENTS = [
  { key: 'iron_mg', label: 'Fer', unit: 'mg', reference: 14 },
  { key: 'magnesium_mg', label: 'Magnésium', unit: 'mg', reference: 375 },
  { key: 'calcium_mg', label: 'Calcium', unit: 'mg', reference: 800 },
  { key: 'potassium_mg', label: 'Potassium', unit: 'mg', reference: 2000 },
  { key: 'zinc_mg', label: 'Zinc', unit: 'mg', reference: 10 },
  { key: 'vitamin_b9_ug', label: 'Vitamine B9', unit: 'µg', reference: 200 },
  { key: 'vitamin_b12_ug', label: 'Vitamine B12', unit: 'µg', reference: 2.5 },
  { key: 'vitamin_c_mg', label: 'Vitamine C', unit: 'mg', reference: 80 },
  { key: 'vitamin_d_ug', label: 'Vitamine D', unit: 'µg', reference: 5 },
]

// En dessous, trop d'ingrédients sans donnée : le total est signalé comme incomplet
const COMPLETE_SHARE = 0.9
// En dessous, le total n'aurait pas de sens : « donnée manquante » à la place
const MIN_SHARE = 0.5

const formatAmount = (value) =>
  value.toLocaleString('fr-FR', { maximumFractionDigits: value < 10 ? 1 : 0 })

// Par portion ; null si l'API ne les a pas calculés
export function getMicronutrientsPerServing(recipe) {
  const values = recipe?.nutrition?.micronutrients
  if (!values) return null
  return MICRONUTRIENTS.filter(({ key }) => Number.isFinite(values[key]?.value)).map(({ key, label, unit, reference }) => ({
    key,
    label,
    amount: `${formatAmount(values[key].value)} ${unit}`,
    percent: Math.round((values[key].value / reference) * 100),
    isIncomplete: values[key].known < COMPLETE_SHARE,
    isMissing: values[key].known < MIN_SHARE,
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
