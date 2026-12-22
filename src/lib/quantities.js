// Lecture et mise à l'échelle des quantités écrites dans les ingrédients

function parseQuantityToken(token) {
  const trimmed = token.trim()

  if (/^\d+\s+\d+\/\d+$/.test(trimmed)) {
    const [whole, fraction] = trimmed.split(/\s+/)
    const [num, den] = fraction.split('/')
    const denominator = Number(den)
    if (!denominator) return null
    return Number(whole) + Number(num) / denominator
  }

  if (/^\d+\/\d+$/.test(trimmed)) {
    const [num, den] = trimmed.split('/')
    const denominator = Number(den)
    if (!denominator) return null
    return Number(num) / denominator
  }

  const normalized = trimmed.replace(',', '.')
  const value = Number(normalized)
  return Number.isFinite(value) ? value : null
}

function formatScaledQuantity(value) {
  if (!Number.isFinite(value)) return ''
  const rounded = Math.round(value * 100) / 100
  if (Number.isInteger(rounded)) return String(rounded)
  return String(rounded).replace('.', ',')
}

export function scaleIngredientText(ingredient, ratio) {
  if (!ingredient || !Number.isFinite(ratio) || ratio <= 0 || ratio === 1) return ingredient

  // Handle common Unicode fractions often found in imported recipes.
  const normalized = ingredient
    .replace(/½/g, '1/2')
    .replace(/⅓/g, '1/3')
    .replace(/⅔/g, '2/3')
    .replace(/¼/g, '1/4')
    .replace(/¾/g, '3/4')

  return normalized.replace(/\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?/g, (match) => {
    const quantity = parseQuantityToken(match)
    if (quantity == null) return match
    return formatScaledQuantity(quantity * ratio)
  })
}
