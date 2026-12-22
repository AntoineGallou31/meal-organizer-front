export const toLines = (text) => text.split('\n').map((line) => line.trim()).filter(Boolean)

// 'plat', 'soupe' ou 'autre' : le type de plat et la protéine ne sont demandés que pour un plat
export function getKind(preview, categoryId) {
  if (!categoryId) return preview.kind
  return preview.nonMealCategories?.[categoryId] ?? 'plat'
}

// Une protéine est attendue si le plat en apporte la dose
export function needsProtein({ dishType, completeWith }) {
  return dishType === 'plat-complet' || (dishType === 'accompagnement' && !completeWith.includes('proteine'))
}

// Champs obligatoires encore vides, { champ: libellé }, dans l'ordre de l'écran
export function getMissingFields(form, kind) {
  const servings = Number(form.servings)
  const missing = {}
  if (!form.title.trim()) missing.title = 'Titre'
  if (!Number.isInteger(servings) || servings < 1) missing.servings = 'Portions'
  if (!toLines(form.ingredientsText).length) missing.ingredients = 'Ingrédients'
  if (!toLines(form.stepsText).length) missing.steps = 'Étapes'
  if (!form.categoryId) missing.category = 'Catégorie'
  if (kind === 'plat') {
    if (!form.dishType) missing.dishType = 'Type de plat'
    if (form.dishType === 'accompagnement' && !form.completeWith.length) missing.completeWith = 'À compléter avec'
    if (needsProtein(form) && !form.proteinCategory) missing.proteinCategory = 'Protéine principale'
    if (form.gluten === '') missing.containsGluten = 'Contient du gluten'
  }
  return missing
}

// Champs qui dépendent des quantités, repris d'une des versions proposées
export function versionToForm(version) {
  return {
    servings: version.servings ?? '',
    ingredientsText: (version.ingredients ?? []).join('\n'),
    dishType: version.dishType ?? '',
    completeWith: version.completeWith ?? [],
    proteinCategory: version.proteinCategory ?? '',
    ...(typeof version.containsGluten === 'boolean'
      ? { gluten: String(version.containsGluten), glutenFreeVariant: version.glutenFreeVariant ?? '' }
      : {}),
  }
}

export function previewToForm(preview) {
  return {
    title: preview.title ?? '',
    imageUrl: preview.imageUrl ?? '',
    sourceUrl: preview.sourceUrl ?? '',
    stepsText: (preview.steps ?? []).join('\n'),
    categoryId: preview.category?.id ?? '',
    months: preview.months ?? [],
    gluten: '',
    glutenFreeVariant: '',
    ...versionToForm(preview.household),
  }
}

export function formToRecipe(form, kind) {
  const isMeal = kind === 'plat'
  const containsGluten = form.gluten === '' ? null : form.gluten === 'true'
  return {
    title: form.title.trim(),
    imageUrl: form.imageUrl.trim() || null,
    sourceUrl: form.sourceUrl.trim() || null,
    servings: Number(form.servings),
    ingredients: toLines(form.ingredientsText),
    steps: toLines(form.stepsText),
    months: form.months,
    categoryIds: [form.categoryId],
    dishType: isMeal ? form.dishType : null,
    completeWith: isMeal && form.dishType === 'accompagnement' ? form.completeWith : [],
    proteinCategory: isMeal && needsProtein(form) ? form.proteinCategory : null,
    containsGluten,
    glutenFreeVariant: containsGluten ? form.glutenFreeVariant.trim() || null : null,
    verified: true,
  }
}
