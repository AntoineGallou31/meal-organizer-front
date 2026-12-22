import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, BadgeCheck, ChevronLeft, Flame, Drumstick, Heart, Leaf, Pencil, Trash2, Users, Utensils, Wheat, WheatOff, MoreVertical } from 'lucide-react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import {
  Block,
  BlockTitle,
  Button,
  Chip,
  List,
  ListInput,
  PortionInput,
  ListItem,
  Navbar,
  Page,
  Preloader,
  Sheet,
} from '../components/ui'
import { Link, useNavigate, useParams } from 'react-router-dom'
import NutritionBlock from '../components/recipes/NutritionBlock'
import { api } from '../lib/api'
import { getUpcomingDays } from '../lib/week'
import { formatCompleteWith, getDishTypeLabel } from '../lib/dishType'
import { getProteinLabel } from '../lib/protein'
import { MONTHS } from '../lib/seasonality'

// Le backend peut ne pas encore connaître les favoris (colonne absente) ou être en mode démo
function getFavoriteErrorMessage(error) {
  if (error?.details?.code === 'DEMO_READ_ONLY') return 'Modification désactivée sur la démo'
  if (error instanceof TypeError) return 'Pas de connexion au serveur'
  return 'Les favoris ne sont pas disponibles pour le moment'
}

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

function scaleIngredientText(ingredient, ratio) {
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

export default function RecipeDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [plannerOpen, setPlannerOpen] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [selectedDate, setSelectedDate] = useState(getUpcomingDays(1)[0].value)
  const [selectedSlot, setSelectedSlot] = useState('dinner')
  const [targetServings, setTargetServings] = useState('')

  const recipeQuery = useQuery({
    queryKey: ['recipe', id],
    queryFn: () => api.getRecipeById(id),
  })

  // Favori : mise à jour optimiste, annulée avec un message court si l'API refuse
  const [favoriteError, setFavoriteError] = useState(null)
  const favoriteMutation = useMutation({
    mutationFn: (isFavorite) => api.setRecipeFavorite(id, isFavorite),
    onMutate: async (isFavorite) => {
      setFavoriteError(null)
      await queryClient.cancelQueries({ queryKey: ['recipe', id] })
      const previous = queryClient.getQueryData(['recipe', id])
      queryClient.setQueryData(['recipe', id], (data) => (data ? { ...data, isFavorite } : data))
      return { previous }
    },
    onError: (error, _isFavorite, context) => {
      if (context?.previous) queryClient.setQueryData(['recipe', id], context.previous)
      setFavoriteError({ id: Date.now(), error })
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['recipe', id] })
      queryClient.invalidateQueries({ queryKey: ['recipes-stats'] })
      // Listes de recettes, dont le dossier Favoris
      queryClient.invalidateQueries({ queryKey: ['recipes'] })
    },
  })

  useEffect(() => {
    if (!favoriteError) return undefined
    const timer = setTimeout(() => setFavoriteError(null), 4000)
    return () => clearTimeout(timer)
  }, [favoriteError])

  const assignMealMutation = useMutation({
    mutationFn: api.createMealPlanItem,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['meal-plan'] })
      setPlannerOpen(false)
    },
  })

  const deleteRecipeMutation = useMutation({
    mutationFn: api.deleteRecipe,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recipes'] })
      queryClient.invalidateQueries({ queryKey: ['recipe-suggestions'] })
      queryClient.invalidateQueries({ queryKey: ['meal-plan'] })
      navigate('/recipes')
    },
  })

  const recipe = recipeQuery.data
  const isFavorite = recipe?.isFavorite === true
  const ingredientCount = (recipe?.ingredients ?? []).length
  const stepCount = (recipe?.steps ?? []).length
  const showSourceOnlyDetail = Boolean(recipe && (ingredientCount === 0 || stepCount === 0))
  const upcomingDays = getUpcomingDays(14)
  const baseServings = Number(recipe?.servings)
  const desiredServings = Number(targetServings)
  const displayedTargetServings =
    targetServings === '' && Number.isFinite(baseServings) && baseServings > 0
      ? String(baseServings)
      : targetServings
  const scalingRatio =
    Number.isFinite(baseServings) && baseServings > 0 && Number.isFinite(desiredServings) && desiredServings > 0
      ? desiredServings / baseServings
      : 1

  const renderedIngredients = (recipe?.ingredients ?? []).map((ingredient) =>
    scaleIngredientText(ingredient, scalingRatio),
  )

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [id])

  return (
    <Page>
      <Navbar
        title="Fiche recette"
        left={
          <Button clear small onClick={() => navigate(-1)} title="Retour">
            <ChevronLeft size={30} />
          </Button>
        }
        right={
          <div className="flex items-center">
          <button
            type="button"
            aria-pressed={isFavorite}
            aria-label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            aria-disabled={!recipe || favoriteMutation.isPending}
            onClick={() => {
              if (!recipe || favoriteMutation.isPending) return
              favoriteMutation.mutate(!isFavorite)
            }}
            className={`flex size-11 flex-none items-center justify-center rounded-full transition hover:bg-sage-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta-700 aria-disabled:opacity-60 ${
              isFavorite ? 'text-rose-700' : 'text-sage-700'
            }`}
          >
            <Heart size={22} aria-hidden="true" fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button clear small title="Actions">
                <MoreVertical size={20} />
              </Button>
            </DropdownMenu.Trigger>

            <DropdownMenu.Content className="min-w-[200px] bg-white rounded-lg shadow-md p-1 z-50">
              <DropdownMenu.Item
                className="px-3 py-2 text-sm cursor-pointer rounded hover:bg-sage-50 focus:outline-none focus:bg-sage-50 flex items-center gap-2"
                onSelect={() => setPlannerOpen(true)}
              >
                Ajouter au calendrier
              </DropdownMenu.Item>

              <DropdownMenu.Item
                className="px-3 py-2 text-sm cursor-pointer rounded hover:bg-sage-50 focus:outline-none focus:bg-sage-50 flex items-center gap-2"
                onSelect={() => navigate(`/recipes/${id}/edit`)}
              >
                Modifier
              </DropdownMenu.Item>

              <DropdownMenu.Separator className="my-1 h-px bg-gray-200" />

              <DropdownMenu.Item
                className="px-3 py-2 text-sm cursor-pointer rounded text-red-700 hover:bg-red-50 focus:outline-none focus:bg-red-50 flex items-center gap-2"
                onSelect={() => setDeleteConfirmOpen(true)}
              >
                Supprimer
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Root>
          </div>
        }
      />

      {favoriteError ? (
        <div
          key={favoriteError.id}
          role="alert"
          className="fixed inset-x-4 bottom-(--bottom-nav-space) z-30 mx-auto max-w-lg rounded-2xl bg-sage-900 px-4 py-3 text-sm text-white shadow-[0_12px_32px_rgba(15,23,42,0.24)]"
        >
          <div className="font-semibold">Favori non enregistré</div>
          <div className="text-sage-300">{getFavoriteErrorMessage(favoriteError.error)}</div>
        </div>
      ) : null}

      {recipeQuery.isLoading ? (
        <Block className="flex items-center justify-center gap-2 py-8 text-sm text-gray-600">
          <Preloader />
          <span>Chargement de la recette...</span>
        </Block>
      ) : null}

      {recipeQuery.isError ? (
        <List inset strong>
          <ListItem title="Impossible de charger la recette" footer={recipeQuery.error?.message} />
        </List>
      ) : null}

      {recipe ? (
        <div>
          {showSourceOnlyDetail ? (
            <>
              <Block strong className="overflow-hidden rounded-2xl bg-white p-0 mb-6">
                {recipe.imageUrl ? (
                  <img src={recipe.imageUrl} alt={recipe.title} className="h-52 w-full object-cover" />
                ) : (
                  <div className="flex h-52 items-center justify-center bg-linear-to-br from-sage-200 to-terracotta-200 text-sm font-semibold text-sage-800">
                    Image non disponible
                  </div>
                )}

                <div className="px-4 py-4">
                  <h1 className="text-xl font-semibold text-sage-900">{recipe.title}</h1>
                </div>
              </Block>

              <Block className="rounded-2xl border border-amber-200 bg-amber-50 text-amber-900 mb-4">
                <div className="flex items-start gap-2 text-sm">
                  <AlertTriangle size={30} className="mt-0.5 shrink-0" />
                  <div>
                    <div className="font-semibold">Recette incomplète</div>
                    <p className="mt-1 text-amber-800">
                      Les ingrédients et/ou la préparation n'ont pas pu être récupérés automatiquement.
                    </p>
                  </div>
                </div>
              </Block>

              <Block className="space-y-2">
                {recipe.sourceUrl ? (
                  <a href={recipe.sourceUrl} target="_blank" rel="noreferrer" className="block">
                    <Button large className="w-full">
                      Voir la recette complète sur le site source
                    </Button>
                  </a>
                ) : null}

                <Button
                  large
                  tonal
                  className="w-full text-red-700"
                  disabled={deleteRecipeMutation.isPending}
                  onClick={() => setDeleteConfirmOpen(true)}
                >
                  <span className="inline-flex items-center gap-2">
                    <Trash2 size={16} /> Supprimer
                  </span>
                </Button>
              </Block>

              {deleteRecipeMutation.isError ? (
                <List inset strong>
                  <ListItem title="Impossible de supprimer la recette" footer={deleteRecipeMutation.error?.message} />
                </List>
              ) : null}
            </>
          ) : (
            <>
              <Block strong className="overflow-hidden rounded-2xl bg-white p-0 mb-6">
                {recipe.imageUrl ? (
                  <img src={recipe.imageUrl} alt={recipe.title} className="h-52 w-full object-cover" />
                ) : (
                  <div className="flex h-52 items-center justify-center bg-linear-to-br from-sage-200 to-terracotta-200 text-sm font-semibold text-sage-800">
                    Image non disponible
                  </div>
                )}

                <div className="px-4 pt-4">
                  {recipe.sourceUrl ? (
                    <a
                      href={recipe.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xl font-semibold text-sage-900 hover:text-terracotta-600"
                    >
                      {recipe.title}
                    </a>
                  ) : (
                    <h1 className="text-xl font-semibold text-sage-900">{recipe.title}</h1>
                  )}
                </div>

                <div className="flex flex-wrap gap-4 p-2 text-sm text-sage-700">
                {(recipe.categories ?? []).length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {recipe.categories.map((category) => (
                      <Chip
                        key={category.id}
                        className="text-sage-900"
                        style={{ backgroundColor: category.color || '#e5e7eb' }}
                      >
                        {category.name}
                      </Chip>
                    ))}
                  </div>
                ) : null}
                {recipe.servings ? (
                  <span className="inline-flex items-center gap-1">
                    <Users size={15} /> {recipe.servings} personnes
                  </span>
                ) : null}
                {recipe.cookCount > 0 ? (
                  <span className="inline-flex items-center gap-1">
                    <Flame size={15} /> Faite {recipe.cookCount} fois
                  </span>
                ) : null}
                {getDishTypeLabel(recipe.dishType) ? (
                  <span className="inline-flex items-center gap-1">
                    <Utensils size={15} aria-hidden="true" /> {getDishTypeLabel(recipe.dishType)}
                    {recipe.completeWith?.length > 0
                      ? `, à compléter avec : ${formatCompleteWith(recipe.completeWith)}`
                      : null}
                  </span>
                ) : null}
                {getProteinLabel(recipe.proteinCategory) ? (
                  <span className="inline-flex items-center gap-1">
                    <Drumstick size={15} aria-hidden="true" /> {getProteinLabel(recipe.proteinCategory)}
                  </span>
                ) : null}
                {typeof recipe.containsGluten === 'boolean' ? (
                  <span className="inline-flex items-center gap-1">
                    {recipe.containsGluten ? (
                      <Wheat size={15} aria-hidden="true" />
                    ) : (
                      <WheatOff size={15} aria-hidden="true" />
                    )}
                    {recipe.containsGluten ? 'Contient du gluten' : 'Sans gluten'}
                  </span>
                ) : null}
                {recipe.verified ? (
                  <span className="inline-flex items-center gap-1 font-medium text-sage-900">
                    <BadgeCheck size={15} aria-hidden="true" /> Vérifiée
                  </span>
                ) : null}
                </div>
                {recipe.glutenFreeVariant ? (
                  <p className="px-4 pb-4 text-sm text-sage-700">
                    <span className="font-semibold text-sage-900">Sans gluten pour Sophie :</span>{' '}
                    {recipe.glutenFreeVariant}
                  </p>
                ) : null}
              </Block>

              {(recipe.months ?? []).length > 0 ? (
                <>
                  <BlockTitle>Saisonnalité</BlockTitle>
                  <Block className="rounded-2xl bg-white mb-4">
                    <div className="flex flex-wrap gap-1.5">
                      {MONTHS.map((month) => {
                        const isIncluded = recipe.months.includes(month.value)
                        const isCurrent = month.number === new Date().getMonth() + 1
                        return (
                          <span
                            key={month.id}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                              isIncluded
                                ? 'bg-sage-700 text-white'
                                : 'bg-sage-50 text-sage-400'
                            } ${isCurrent ? 'ring-2 ring-terracotta-400 ring-offset-1' : ''}`}
                          >
                            {isIncluded ? <Leaf size={11} /> : null}
                            {month.label}
                          </span>
                        )
                      })}
                    </div>
                  </Block>
                </>
              ) : null}

              <BlockTitle>Ingrédients</BlockTitle>
              <List>
                {Number.isFinite(baseServings) && baseServings > 0 ? (
                  <PortionInput
                    label="Portions"
                    min={1}
                    value={displayedTargetServings}
                    onChange={(event) => {
                      setTargetServings(event.target.value)
                      if (event.target.value === '') {
                        setTargetServings(String(baseServings))
                      }
                    }}
                  />
                ) : null}

                {renderedIngredients.length > 0 ? (
                  renderedIngredients.map((ingredient, index) => (
                    <ListItem key={`${ingredient}-${index}`} title={ingredient} />
                  ))
                ) : (
                  <ListItem
                    title="Ingrédients indisponibles"
                    text={
                      recipe.sourceUrl ? (
                        <a
                          href={recipe.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-terracotta-700 underline underline-offset-2 hover:text-terracotta-600"
                        >
                          Voir la recette originale
                        </a>
                      ) : null
                    }
                  />
                )}
              </List>

              <NutritionBlock recipe={recipe} />

              <BlockTitle>Préparation</BlockTitle>
              <List>
                {(recipe.steps ?? []).length > 0 ? (
                  (recipe.steps ?? []).map((step, index) => (
                    <ListItem key={`${step}-${index}`} title={`${step}`} />
                  ))
                ) : (
                  <ListItem
                    title="Étapes de préparation indisponibles"
                    text={
                      recipe.sourceUrl ? (
                        <a
                          href={recipe.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-terracotta-700 underline underline-offset-2 hover:text-terracotta-600"
                        >
                          Voir la recette originale
                        </a>
                      ) : null
                    }
                  />
                )}
              </List>

              <Block className="space-y-2">
                <Button large className="w-full" onClick={() => setPlannerOpen(true)}>
                  Ajouter au calendrier
                </Button>

                <Link to={`/recipes/${id}/edit`} className="block">
                  <Button large tonal className="w-full">
                    <span className="inline-flex items-center gap-2">
                      <Pencil size={16} /> Modifier
                    </span>
                  </Button>
                </Link>

                <Button
                  large
                  tonal
                  className="w-full text-red-700"
                  disabled={deleteRecipeMutation.isPending}
                  onClick={() => setDeleteConfirmOpen(true)}
                >
                  <span className="inline-flex items-center gap-2">
                    <Trash2 size={16} /> Supprimer
                  </span>
                </Button>
              </Block>

              {assignMealMutation.isError ? (
                <List inset strong>
                  <ListItem title="Impossible d’ajouter au planning" footer={assignMealMutation.error?.message} />
                </List>
              ) : null}

              {deleteRecipeMutation.isError ? (
                <List inset strong>
                  <ListItem title="Impossible de supprimer la recette" footer={deleteRecipeMutation.error?.message} />
                </List>
              ) : null}

              {(recipe.similarRecipes ?? []).length > 0 ? (
                <>
                  <BlockTitle>Recettes similaires</BlockTitle>
                  <List inset strong>
                    {recipe.similarRecipes.map((similarRecipe) => (
                      <ListItem
                        key={similarRecipe.id}
                        title={similarRecipe.title}
                        onClick={() => navigate(`/recipes/${similarRecipe.id}`)}
                      />
                    ))}
                  </List>
                </>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      <Sheet opened={plannerOpen} onBackdropClick={() => setPlannerOpen(false)}>
        <div className="p-4">
          <div className="mb-3">
            <div className="text-base font-semibold text-sage-900">Planifier ce repas</div>
            <div className="text-sm text-sage-700">Ajoutez la recette dans votre calendrier</div>
          </div>

          <List  >
            <ListInput
              label="Jour"
              type="select"
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value)}
            >
              {upcomingDays.map((day) => (
                <option key={day.value} value={day.value}>
                  {day.label}
                </option>
              ))}
            </ListInput>

            <ListInput
              label="Moment"
              type="select"
              value={selectedSlot}
              onChange={(event) => setSelectedSlot(event.target.value)}
            >
              <option value="lunch">Midi</option>
              <option value="dinner">Soir</option>
            </ListInput>
          </List>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button tonal onClick={() => setPlannerOpen(false)}>
              Annuler
            </Button>
            <Button
              disabled={assignMealMutation.isPending || !recipe}
              onClick={() => {
                if (!recipe) return
                assignMealMutation.mutate({ date: selectedDate, slot: selectedSlot, type: 'recipe', recipeId: recipe.id })
              }}
            >
              {assignMealMutation.isPending ? 'Ajout en cours...' : 'Confirmer'}
            </Button>
          </div>
        </div>
      </Sheet>


      <Sheet opened={deleteConfirmOpen} onBackdropClick={() => setDeleteConfirmOpen(false)}>
        <div className="p-4">
          <div className="mb-3">
            <div className="text-base font-semibold text-sage-900">Supprimer cette recette ?</div>
            <div className="text-sm text-sage-700">Cette action est définitive et ne peut pas être annulée.</div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button tonal onClick={() => setDeleteConfirmOpen(false)}>
              Annuler
            </Button>
            <Button
              className="bg-red-600"
              disabled={deleteRecipeMutation.isPending || !recipe}
              onClick={() => {
                if (!recipe) return
                setDeleteConfirmOpen(false)
                deleteRecipeMutation.mutate(recipe.id)
              }}
            >
              {deleteRecipeMutation.isPending ? 'Suppression...' : 'Supprimer'}
            </Button>
          </div>
        </div>
      </Sheet>
    </Page>
  )
}