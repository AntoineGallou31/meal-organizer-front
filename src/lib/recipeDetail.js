// Mise en forme des informations de la fiche recette
import { MONTHS } from './seasonality.js'

// Unités séparées du nom de l'ingrédient dans la colonne des quantités.
// Les autres mots (« bouquet », « gousse »…) restent dans le nom.
const UNITS = [
  [/^c(?:uillères?|uil\.?|\.)?\s*à\s*s(?:oupe|\.)?/i, 'c. à s.'],
  [/^c(?:uillères?|uil\.?|\.)?\s*à\s*c(?:afé|\.)?/i, 'c. à c.'],
  [/^cs\b/i, 'c. à s.'],
  [/^cc\b/i, 'c. à c.'],
  [/^(?:kg|mg|g|cl|dl|ml|l)\b/i, null],
  [/^pincées?\b/i, null],
]

const QUANTITY = /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?|[½¼¾⅓⅔])\s*/

// « 250 g de bœuf haché » → { quantity: '250 g', name: 'bœuf haché' }
export function splitIngredient(text) {
  const value = String(text ?? '').trim()
  const match = value.match(QUANTITY)
  if (!match) return { quantity: '', name: value }

  let quantity = match[1]
  let rest = value.slice(match[0].length)
  for (const [pattern, label] of UNITS) {
    const unit = rest.match(pattern)
    if (!unit) continue
    const written = unit[0]
    quantity = `${quantity} ${label ?? (/^l$/i.test(written) ? 'L' : written)}`
    rest = rest.slice(written.length).trimStart()
    rest = rest.replace(/^(?:de\s+|d['’]\s*)/i, '')
    break
  }
  return { quantity, name: rest }
}

// « 55,2 » → « 55 », « 4,5 » reste « 4,5 »
export function formatGrams(grams) {
  const value = grams < 10 ? Math.round(grams * 10) / 10 : Math.round(grams)
  return value.toLocaleString('fr-FR')
}

// Durées et four rappelés sous une étape : « 25 min », « 1 h 30 », « Four 180 °C »
const DURATION = /(\d+(?:[.,]\d+)?(?:\s*(?:à|-|–)\s*\d+(?:[.,]\d+)?)?)\s*(minutes?|min|heures?|h)(?![a-zàâäéèêëîïôöûüç])(?:\s*(\d{1,2})\b)?/gi
const OVEN = /\bfour\b[^.]*?(\d{2,3})\s*°\s*C/i

export function getStepChips(step) {
  const text = String(step ?? '')
  const chips = []
  const oven = text.match(OVEN)
  if (oven) chips.push(`Four ${oven[1]} °C`)
  for (const match of text.matchAll(DURATION)) {
    const amount = match[1].replace(/\s*(?:à|-|–)\s*/, ' à ')
    const isHour = /^h/i.test(match[2])
    const label = isHour ? `${amount} h${match[3] ? ` ${match[3]}` : ''}` : `${amount} min`
    if (!chips.includes(label)) chips.push(label)
  }
  return chips
}

// Mois de saison d'une recette, dans l'ordre de l'année
export function getSeasonMonths(recipe) {
  const months = new Set(recipe?.months ?? [])
  return MONTHS.map((month) => ({ ...month, inSeason: months.has(month.value) }))
}

// « de septembre à mars », « de mars à mai et de septembre à novembre », « en mai »
export function formatSeasonRange(months) {
  const flags = months.map((month) => month.inSeason)
  const count = flags.filter(Boolean).length
  if (count === 0) return null
  if (count === 12) return "toute l'année"

  // Les périodes commencent après un mois hors saison, en faisant le tour de l'année
  const runs = []
  for (let i = 0; i < 12; i += 1) {
    if (!flags[i] || flags[(i + 11) % 12]) continue
    let end = i
    while (flags[(end + 1) % 12]) end = (end + 1) % 12
    runs.push([i, end])
  }
  runs.sort((a, b) => a[0] - b[0])
  const name = (index) => months[index].label.toLowerCase()
  return runs
    .map(([start, end]) => (start === end ? `en ${name(start)}` : `de ${name(start)} à ${name(end)}`))
    .join(' et ')
}

// « jardiner-malin.fr »
export function getSourceDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return null
  }
}

export function formatCookCount(count) {
  if (!Number.isFinite(count)) return null
  if (count <= 0) return 'Jamais cuisinée'
  return `Cuisinée ${count} fois`
}

const kcalFormat = (value) => `${Math.round(value).toLocaleString('fr-FR')} kcal`
export { kcalFormat as formatKcal }

// Nom court d'un aliment Ciqual : « Oignon, cru » → « oignon »
export function shortFoodName(foodName) {
  return String(foodName ?? '').split(',')[0].trim().toLowerCase()
}
