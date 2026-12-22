// Protéine principale choisie à la main (jamais calculée), dans l'ordre d'affichage
export const PROTEIN_CATEGORIES = [
  { value: 'viande-rouge', label: 'Viande rouge' },
  { value: 'volaille', label: 'Volaille' },
  { value: 'porc', label: 'Porc' },
  { value: 'poisson-gras', label: 'Poisson gras' },
  { value: 'poisson-blanc', label: 'Poisson blanc' },
  { value: 'fruits-de-mer', label: 'Fruits de mer' },
  { value: 'legumineuses', label: 'Légumineuses' },
  { value: 'oeufs', label: 'Œufs' },
]

export function getProteinLabel(proteinCategory) {
  return PROTEIN_CATEGORIES.find((protein) => protein.value === proteinCategory)?.label ?? null
}
