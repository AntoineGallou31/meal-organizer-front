// Rappel des quantités dans les étapes : « ajouter le riz » devient « ajouter le riz (240 g) ».
// Calculé à l'affichage : le texte enregistré ne change pas et le rappel suit les portions.
// En cas de doute (deux ingrédients possibles, quantité déjà écrite, « un peu de »), rien n'est ajouté.
import { scaleIngredientText } from './quantities.js'

// Chaque mot est gardé tel quel et au singulier, pour les deux façons de comparer
const words = (text) => new Set(text.trim().split(/\s+/).flatMap((word) => [plain(word), stem(word)]))

const NUMBER = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?\s*[½⅓⅔¼¾]?|[½⅓⅔¼¾])`
const UNIT = String.raw`(?:kg|gr|g|mg|cl|ml|dl|l|litres?|c(?:uill?(?:[èe]res?)?)?\.?\s*(?:à|a)\s*(?:soupe|caf[ée]|s\.?|c\.?)|c[àa]?[sc]|gousses?|tranches?|sachets?|cubes?|bo[iî]tes?|boules?|bouquets?|bottes?|branches?|brins?|feuilles?|tiges?|poign[ée]es?|pinc[ée]es?|verres?|tasses?|pots?|doses?|barquettes?|briques?|b[âa]tons?|morceaux?|rouleaux?)`
const LETTER_END = String.raw`(?![\p{L}])`
const QUANTITY = new RegExp(
  String.raw`^\s*((?:environ\s+|~\s*)?${NUMBER}(?:\s*(?:à|-|ou)\s*${NUMBER})?)(?:\s*(${UNIT})${LETTER_END}\.?)?\s*`,
  'iu',
)
const ESTIMATED = new RegExp(String.raw`\((~\s*${NUMBER}\s*(?:kg|g|cl|ml|l))\)`, 'iu')

// Mots de liaison, ignorés entre deux mots d'un même ingrédient
const LINKS = words('de d du des la le les l au aux a en')
// Qualificatifs sans valeur pour reconnaître l'ingrédient
const QUALIFIERS = words(`petit petite gros grosse grand grande beau bel belle jeune bon bonne fin fine demi
  moyen moyenne beaux environ bio bien`)
// « Une trentaine de cerises »
const APPROXIMATIONS = words('un une quelques dizaine douzaine quinzaine vingtaine trentaine')
// Contenants et découpes : « filets de poulet » se retrouve aussi avec « poulet »
const PARTS = words(`pousse feuille filet tranche gousse escalope pave boule boite sachet botte bouquet brin branche
  morceau viande chair steak dos blanc haut cuisse aiguillette de rondelle lamelle lardon tete tige cube copeau
  bille fleur bouche emince coeur batonnet baton lentille`)
// Trop vagues seuls : « la sauce » désigne souvent la préparation, pas « sauce tomate »
const VAGUE = words(`sauce jus pate puree zeste melange graine eau poudre noix blanc jaune coeur fleur pousse feuille
  filet tranche boule morceau viande chair haut dos tete pave cube boite sachet botte bouquet brin branche baton
  extrait arome epice herbe fruit legume preparation glace farce garniture base fond copeau bille tige pepite eclat
  gousse creme fromage poitrine cote biscuit flocon petale rondelle lamelle emince bouche batonnet cuisse`)
// « jus de citron », « huile de coco » : la quantité du citron ou de la noix de coco n'y a pas sa place
const COMPOUNDS = words(`sauce jus zeste puree concentre coulis huile lait eau bouillon blanc jaune noix creme confiture
  farine pate gratin tarte salade beurre fecule sirop vinaigre moutarde graine soupe veloute poudre peau os
  trognon pepin noyau queue fane tete coque coquille cuisson marinade feuille_de taille facon forme equivalent
  appareil caviar compote curry riz_au tagliatelle goût gout parfum arome extrait
  chapeau dessus fond interieur chair pulpe pied vert reste`)
const JOINED_NOUNS = words('sauce puree concentre coulis soupe creme veloute')
const PORTIONS = words('moitie tiers quart reste restant partie')
const ONE_OF_MANY = words('premier premiere deuxieme dernier derniere chaque')
const MEASURES = words('g gr kg mg ml cl dl l litre c s cs cc ca cuillere cuiller cuil soupe cafe verre tasse cas cac dose disque portion')
const COUNTED_UNIT = /^(?:gousse|tranche|sachet|cube|boite|boule|bouquet|botte|branche|brin|feuille|tige|poignee|pincee|verre|tasse|pot|dose|barquette|brique|baton)s?$/
const SOME = words('peu filet pincee noisette noix quelques trait goutte nuage pluie voile soupcon poignee')
const WATER_VESSELS = words('casserole marmite faitout volume bain cocotte saladier bol')
const NUMBER_WORDS = words('deux trois quatre cinq six sept huit dix demi')
const FOLLOWING_ADJECTIVES = words(`rouge jaune vert verte blanc blanche noir noire frais fraiche fondu fondue battu
  battue cuit cuite cru crue tiede chaud chaude froid froide entier entiere surgele mou pommade liquide epais
  epaisse complet complete basmati nouveau nouvelle doux douce sec seche rose moulu moulue brun roux glace vierge
  extra fume fumee concasse concassee concassees cerise chimique`)
const PREPARED = /(?:é|és|ée|ées|i|is|ie|ies|u|us|ue|ues)$/u
const NOT_ADJECTIVES = words('puis qui ainsi aussi si parmi plus dessus dessous sous jus jusqu mais quelques ou lui celui depuis au du menu vous nous tous pas')
const CONTINUES = words('en a au aux dans avec par de d sur')

function plain(text) {
  return text.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

function stem(word) {
  const base = plain(word)
  // « pâtes » (féculent) et « pâte » (à tarte) sont deux ingrédients différents
  if (base === 'pates') return base
  // « maïs » n'est pas « mais », et un moule « beurré » n'est pas du beurre
  if (base === 'mais') return word.toLowerCase().normalize('NFC') === 'maïs' ? 'maïs' : base
  if (/^(?:beurr|huil|sucr|poivr|farin|sal|vinaigr)ée?s?$/i.test(word.normalize('NFC'))) return `${base}#`
  return base.length > 3 ? base.replace(/[sx]$/, '') : base
}

function tokenize(text) {
  return [...text.matchAll(/[\p{L}\p{M}]+|\d+(?:[.,/]\d+)?|[½⅓⅔¼¾]/gu)].map((match) => ({
    raw: match[0],
    stem: stem(match[0]),
    start: match.index,
    end: match.index + match[0].length,
  }))
}

function parseIngredient(text) {
  const estimated = text.match(ESTIMATED)
  let rest = text.replace(/\u200b/g, '').replace(/\u00a0/g, ' ').replace(/\([^)]*\)/g, ' ').trim()
  const quantity = rest.match(QUANTITY)
  let amount = null
  let unit = ''

  if (quantity) {
    amount = quantity[1].trim()
    unit = quantity[2] ?? ''
    rest = rest.slice(quantity[0].length)
  } else if (estimated && !/^(?:un peu|quelques|zeste|jus)/i.test(rest)) {
    amount = estimated[1]
  }

  // « pour le moule », « + 2 jaunes », « , haché » : précisions, pas le nom
  const name = rest.split(/,|\+|:|\s(?:pour|sans|avec|soit|et|environ)\s/i)[0]
  const names = name
    .split(/\sou\s/i)
    .map((option) => tokenize(option).map((t) => t.stem).filter((s) => !LINKS.has(s) && !QUALIFIERS.has(s) && !APPROXIMATIONS.has(s) && !/\d/.test(s)))
    .filter((option) => option.length > 0)
  const isMixed = /\+|\d.*\set\s.*\d/.test(text.replace(/\([^)]*\)/g, ''))

  // Noms possibles dans une étape, du plus précis au plus court
  const keys = []
  for (const option of names) {
    keys.push(option)
    if (PARTS.has(option[0]) && option.length > 1) keys.push(option.slice(1))
  }
  return { amount: isMixed ? null : amount, unit, keys }
}

// Compte les mots de l'ingrédient retrouvés à partir de cette position de l'étape
function matchKey(text, tokens, index, key) {
  if (tokens[index].stem !== key[0]) return null
  let matched = 1
  let last = index
  let cursor = index + 1
  while (matched < key.length) {
    while (cursor < tokens.length && (LINKS.has(tokens[cursor].stem) || QUALIFIERS.has(tokens[cursor].stem))) cursor += 1
    const found = cursor < tokens.length && cursor - last <= 3 ? key.indexOf(tokens[cursor].stem, matched) : -1
    if (found === -1 || !/^[\p{L}\p{M}\s'’-]*$/u.test(text.slice(tokens[last].end, tokens[cursor].start))) break
    matched = found + 1
    last = cursor
    cursor += 1
  }
  const length = tokens.slice(index, last + 1).filter((t) => !LINKS.has(t.stem)).length
  if (length === 1 && key.length > 1 && VAGUE.has(key[0])) return null
  return { length, last }
}

function findMention(text, tokens, index, ingredients) {
  let best = null
  let tied = false
  ingredients.forEach((ingredient, position) => {
    let own = null
    for (const key of ingredient.keys) {
      const match = matchKey(text, tokens, index, key)
      if (match && (!own || match.length > own.length)) own = { ...match, exact: match.length === key.length }
    }
    if (!own) return
    if (!best || own.length > best.length || (own.length === best.length && own.exact && !best.exact)) {
      best = { ...own, position }
      tied = false
    } else if (own.length === best.length && own.exact === best.exact) {
      tied = true
    }
  })
  return best ? { ...best, tied } : null
}

// Ce que dit la phrase juste avant l'ingrédient : quantité déjà donnée, partie, préparation dérivée
function readContext(text, tokens, index) {
  const before = []
  for (let i = index - 1; i >= 0 && before.length < 6; i -= 1) {
    if (/[.;:,()!?]\s/.test(text.slice(tokens[i].end, tokens[i + 1].start))) break
    if (['et', 'puis', 'avec', 'dans', 'ou'].includes(tokens[i].stem)) break
    before.push(tokens[i])
  }
  const linked = before.findIndex((t) => !LINKS.has(t.stem))
  // « sauce tomate » se dit sans « de », contrairement à « jus de citron »
  const isDirect = linked === 0 && JOINED_NOUNS.has(before[0].stem)
  const noun = linked > 0 || isDirect ? before[linked].stem : null
  // « 2 belles tranches de », « 10 cl de » : la quantité est déjà dans l'étape
  const counted = before.find((t) => !LINKS.has(t.stem) && !QUALIFIERS.has(t.stem) && !PARTS.has(t.stem) && !MEASURES.has(t.stem))
  return {
    noun,
    hasNumber: MEASURES.has(noun) || Boolean(counted && (/[\d½⅓⅔¼¾]/.test(counted.raw) || NUMBER_WORDS.has(counted.stem))),
    some: before.some((t) => ['peu', 'quelque', 'quelques'].includes(t.stem)) || (noun && SOME.has(noun)),
    one: ['un', 'une'].includes(counted?.stem),
    portion: before.some((t) => PORTIONS.has(t.stem)) || ONE_OF_MANY.has(before[0]?.stem),
  }
}

// Place le rappel après l'adjectif : « oignons rouges (2) », mais « jambon (320 g) coupé en dés »
function extendOverAdjectives(text, tokens, last) {
  let end = last
  while (end + 1 < tokens.length && end - last < 2) {
    const next = tokens[end + 1]
    if (!/^\s+$/.test(text.slice(tokens[end].end, next.start))) break
    const known = FOLLOWING_ADJECTIVES.has(next.stem) || FOLLOWING_ADJECTIVES.has(plain(next.raw))
    const prepared = next.raw.length > 3 && PREPARED.test(next.raw) && !NOT_ADJECTIVES.has(plain(next.raw))
    if (!known && !prepared) break
    const after = tokens[end + 2]
    if (!known && after && CONTINUES.has(after.stem) && /^\s+$/.test(text.slice(next.end, after.start))) break
    end += 1
  }
  return end
}

function formatAmount(ingredient, ratio, mentionStems) {
  const amount = scaleIngredientText(ingredient.amount, ratio).replace(/^~\s*/, '~')
  let { unit } = ingredient
  // « les gousses d'ail (3) » plutôt que « (3 gousses) »
  if (unit && mentionStems.has(stem(unit))) unit = ''
  if (!unit) return amount
  const value = Number(amount.replace(',', '.'))
  if (COUNTED_UNIT.test(plain(unit)) && Number.isFinite(value)) {
    unit = value >= 2 ? unit.replace(/s?$/, 's') : unit.replace(/s$/, '')
  }
  return `${amount} ${unit}`
}

/**
 * Découpe chaque étape en morceaux { text } et { quantity }, dans l'ordre d'affichage.
 * La quantité est rappelée une seule fois, à la première étape qui utilise l'ingrédient.
 */
export function addQuantitiesToSteps(steps, ingredientTexts, ratio = 1) {
  const ingredients = (ingredientTexts ?? []).map(parseIngredient)
  const mentions = []

  ;(steps ?? []).forEach((step, stepIndex) => {
    const text = String(step)
    const tokens = tokenize(text)
    for (let i = 0; i < tokens.length; i += 1) {
      const mention = findMention(text, tokens, i, ingredients)
      if (!mention) continue
      const context = readContext(text, tokens, i)
      const next = tokens[mention.last + 1]
      const afterNext = tokens[mention.last + 2]
      // « lait de coco » quand l'ingrédient est « lait »
      const isOther =
        (next && ['de', 'd'].includes(next.stem) && afterNext && !LINKS.has(afterNext.stem) && !/\d/.test(afterNext.raw)) ||
        (context.noun && COMPOUNDS.has(context.noun) && !context.portion) ||
        // « à l'eau bouillante », « sous l'eau » : l'eau de cuisson ou de rinçage, pas l'ingrédient
        (tokens[i].stem === 'eau' &&
          (WATER_VESSELS.has(context.noun) ||
            /\b(?:sous|dans)\s+(?:de\s+)?l['’]$/i.test(text.slice(0, tokens[i].start)) ||
            /^(?:bouillant|sale|froid|frais|fraich|petillant)/.test(plain(next?.raw ?? '')))) ||
        // « servir le curry » : le plat, pas l'épice
        (tokens[i].stem === 'curry' && /serv|dress/i.test(text.slice(0, tokens[i].start).split(/[.!?]\s/).pop()))
      mentions.push({ ...mention, ...context, stepIndex, first: i, tokens, text, isOther })
      i = mention.last
    }
  })

  const insertions = (steps ?? []).map(() => [])
  ingredients.forEach((ingredient, position) => {
    if (!ingredient.amount) return
    const own = mentions.filter((m) => m.position === position && !m.isOther)
    const first = own[0]
    if (!first || first.tied || first.hasNumber || first.some) return
    // « ajouter un œuf » quand il en faut trois
    if (first.one && ingredient.amount !== '1' && (!ingredient.unit || COUNTED_UNIT.test(plain(ingredient.unit)))) return

    const { tokens, text } = first
    const isSplit = own.some((m) => m.portion || m.hasNumber)
    const mentionStems = new Set(tokens.slice(Math.max(0, first.first - 3), first.last + 1).map((t) => t.stem))
    const label = formatAmount(ingredient, ratio, mentionStems)
    const isPlural = /[sx]$/i.test(tokens[first.first].raw)
    // « l'oignon (1) » n'apprend rien
    if (label === '1' && !isPlural) return

    const end = tokens[extendOverAdjectives(text, tokens, first.last)].end
    // Une quantité entre parenthèses est déjà écrite dans l'étape
    if (/^\s*\([^)]*\d/.test(text.slice(end))) return
    insertions[first.stepIndex].push({ end, quantity: isSplit ? `${label} en tout` : label })
  })

  return (steps ?? []).map((step, stepIndex) => {
    const text = String(step)
    const parts = []
    let cursor = 0
    for (const { end, quantity } of insertions[stepIndex].sort((a, b) => a.end - b.end)) {
      parts.push({ text: text.slice(cursor, end) }, { quantity })
      cursor = end
    }
    parts.push({ text: text.slice(cursor) })
    return parts.filter((part) => part.quantity || part.text)
  })
}
