// Vérifie le rappel des quantités dans les étapes : npm run check:steps
import assert from 'node:assert/strict'
import { addQuantitiesToSteps } from '../src/lib/stepQuantities.js'

const render = (steps, ingredients, ratio) =>
  addQuantitiesToSteps(steps, ingredients, ratio).map((parts) =>
    parts.map((part) => (part.quantity ? ` (${part.quantity})` : part.text)).join(''),
  )

const cases = [
  ['quantité simple', ['Ajoutez le riz.'], ['240 g de riz'], ['Ajoutez le riz (240 g).']],
  ['suit les portions', ['Ajoutez le riz.'], ['240 g de riz'], ['Ajoutez le riz (360 g).'], 1.5],
  ['une seule fois', ['Rincez le riz.', 'Cuire le riz.'], ['240 g de riz'], ['Rincez le riz (240 g).', 'Cuire le riz.']],
  ['le plus précis gagne', ['Versez le lait de coco.'], ['10 cl de lait', '20 cl de lait de coco'], ['Versez le lait de coco (20 cl).']],
  ['pas un dérivé', ['Ajoutez la sauce tomate.'], ['3 tomates'], ['Ajoutez la sauce tomate.']],
  ['quantité déjà écrite', ["Chauffez 2 càs d'huile."], ["4 c. à soupe d'huile"], ["Chauffez 2 càs d'huile."]],
  ['utilisé en deux fois', ['Ajoutez la moitié du comté.', 'Parsemez du reste du comté.'], ['100 g de comté'], ['Ajoutez la moitié du comté (100 g en tout).', 'Parsemez du reste du comté.']],
  ['un peu de', ["Versez un peu d'huile."], ["2 c. à soupe d'huile"], ["Versez un peu d'huile."]],
  ['un seul', ["Émincez l'oignon."], ['1 oignon'], ["Émincez l'oignon."]],
  ['un seul, doublé', ["Émincez l'oignon."], ['1 oignon'], ["Émincez l'oignon (2)."], 2],
  ['gousses', ["Hachez l'ail."], ["1 gousse d'ail"], ["Hachez l'ail (2 gousses)."], 2],
  ['deux ingrédients possibles', ['Ajoutez les tomates.'], ['3 tomates cerises', '2 tomates séchées'], ['Ajoutez les tomates.']],
  ['eau de cuisson', ["Plongez dans l'eau bouillante."], ["20 cl d'eau"], ["Plongez dans l'eau bouillante."]],
  ['moule beurré', ['Versez dans un moule beurré.'], ['20 g de beurre'], ['Versez dans un moule beurré.']],
  ['adjectif', ['Ajoutez les oignons rouges hachés.'], ['2 oignons rouges'], ['Ajoutez les oignons rouges hachés (2).']],
]

for (const [name, steps, ingredients, expected, ratio] of cases) {
  assert.deepEqual(render(steps, ingredients, ratio), expected, name)
}
console.log(`${cases.length} cas vérifiés`)
