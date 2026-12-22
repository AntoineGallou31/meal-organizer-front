export const DISH_TYPES = [
  { value: 'plat-complet', label: 'Plat complet' },
  { value: 'accompagnement', label: 'Accompagnement' },
]

export const COMPLETE_WITH = [
  { value: 'proteine', label: 'Protéine' },
  { value: 'feculent', label: 'Féculent' },
  { value: 'legumes', label: 'Légumes' },
]

export function getDishTypeLabel(dishType) {
  return DISH_TYPES.find((type) => type.value === dishType)?.label ?? null
}

// ['feculent', 'proteine'] -> 'protéine + féculent'
export function formatCompleteWith(completeWith = []) {
  return COMPLETE_WITH.filter((item) => completeWith.includes(item.value))
    .map((item) => item.label.toLowerCase())
    .join(' + ')
}
