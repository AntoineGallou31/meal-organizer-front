import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import clsx from 'clsx'
import { AlertTriangle, ArrowUpRight, ChevronLeft, Heart, MoreVertical, Pencil, Trash2, Utensils } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Preloader, Sheet } from '../components/ui'
import UndoSnackbar from '../components/planning/UndoSnackbar'
import useMealPlanMutations from '../components/planning/useMealPlanMutations'
import AddToPlanningSheet from '../components/recipes/detail/AddToPlanningSheet'
import IngredientsTab from '../components/recipes/detail/IngredientsTab'
import NutritionTab from '../components/recipes/detail/NutritionTab'
import RecipeFacts from '../components/recipes/detail/RecipeFacts'
import StepsTab from '../components/recipes/detail/StepsTab'
import { api } from '../lib/api'
import { formatSlotShort } from '../lib/mealPlan'
import { formatCookCount, getSourceDomain } from '../lib/recipeDetail'
import { getWriteErrorMessage, pickFallbackColor, tintColor } from '../lib/recipes'
import { useCanEditRecipes } from '../lib/session'

const TABS = [
  { id: 'ingredients', label: 'Ingrédients' },
  { id: 'preparation', label: 'Préparation' },
  { id: 'nutrition', label: 'Nutrition' },
]

const NOTICE_DELAY_MS = 4000

const roundButton =
  'flex size-11 flex-none items-center justify-center rounded-full bg-white/92 text-sage-900 shadow-[0_1px_4px_rgba(15,23,42,0.12)] transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta-700'

const menuItem =
  'flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-sage-900 outline-none hover:bg-sage-50 focus:bg-sage-50'

// Le backend peut ne pas encore connaître les favoris (colonne absente) ou être en mode démo
function getFavoriteErrorMessage(error) {
  if (error?.details?.code === 'DEMO_READ_ONLY') return 'Modification désactivée sur la démo'
  if (error instanceof TypeError) return 'Pas de connexion au serveur'
  return 'Les favoris ne sont pas disponibles pour le moment'
}

function RecipeHero({ recipe }) {
  const [failedUrl, setFailedUrl] = useState(null)
  const color = recipe.categories?.[0]?.color || pickFallbackColor(recipe.id)

  if (recipe.imageUrl && recipe.imageUrl !== failedUrl) {
    return (
      <img
        src={recipe.imageUrl}
        alt=""
        onError={() => setFailedUrl(recipe.imageUrl)}
        className="absolute inset-0 size-full object-cover"
      />
    )
  }

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 flex items-center justify-center text-sage-700"
      style={{ background: tintColor(color, 30) }}
    >
      <Utensils size={40} strokeWidth={1.6} />
    </div>
  )
}

export default function RecipeDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const canEdit = useCanEditRecipes()
  const [tab, setTab] = useState('ingredients')
  const [plannerOpen, setPlannerOpen] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [targetServings, setTargetServings] = useState(null)
  const [notice, setNotice] = useState(null)

  const recipeQuery = useQuery({
    queryKey: ['recipe', id],
    queryFn: () => api.getRecipeById(id),
  })
  const recipe = recipeQuery.data

  const showNotice = (title, detail) => setNotice({ id: Date.now(), type: 'info', title, detail })

  useEffect(() => {
    if (!notice) return undefined
    const timer = setTimeout(() => setNotice(null), NOTICE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [notice])

  // Nouvelle recette : premier onglet et portions d'origine, en haut de la page
  const [shownId, setShownId] = useState(id)
  if (shownId !== id) {
    setShownId(id)
    setTab('ingredients')
    setTargetServings(null)
  }
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [id])

  // Favori : mise à jour optimiste, annulée avec un message court si l'API refuse
  const favoriteMutation = useMutation({
    mutationFn: (isFavorite) => api.setRecipeFavorite(id, isFavorite),
    onMutate: async (isFavorite) => {
      await queryClient.cancelQueries({ queryKey: ['recipe', id] })
      const previous = queryClient.getQueryData(['recipe', id])
      queryClient.setQueryData(['recipe', id], (data) => (data ? { ...data, isFavorite } : data))
      return { previous }
    },
    onError: (error, _isFavorite, context) => {
      if (context?.previous) queryClient.setQueryData(['recipe', id], context.previous)
      showNotice('Favori non enregistré', getFavoriteErrorMessage(error))
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['recipe', id] })
      queryClient.invalidateQueries({ queryKey: ['recipes-stats'] })
      // Listes de recettes, dont le dossier Favoris
      queryClient.invalidateQueries({ queryKey: ['recipes'] })
    },
  })

  const { addItem } = useMealPlanMutations({
    onError: (error) => showNotice("Le planning n'a pas été modifié", getWriteErrorMessage(error)),
  })

  const deleteRecipeMutation = useMutation({
    mutationFn: api.deleteRecipe,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recipes'] })
      queryClient.invalidateQueries({ queryKey: ['recipe-suggestions'] })
      queryClient.invalidateQueries({ queryKey: ['meal-plan'] })
      navigate('/recipes')
    },
    onError: (error) => showNotice('Impossible de supprimer la recette', getWriteErrorMessage(error)),
  })

  const addToPlanning = ({ date, slot, leftovers }) => {
    const planned = { id: recipe.id, title: recipe.title, imageUrl: recipe.imageUrl, categories: recipe.categories }
    addItem({ date, slot, type: 'recipe', recipe: planned })
    if (leftovers) addItem({ ...leftovers, type: 'note' })
    setPlannerOpen(false)
    showNotice('Ajouté au planning', formatSlotShort(date, slot))
  }

  const isFavorite = recipe?.isFavorite === true
  const baseServings = Number(recipe?.servings)
  const hasServings = Number.isFinite(baseServings) && baseServings > 0
  const servings = targetServings ?? (hasServings ? baseServings : 1)
  const ratio = hasServings ? servings / baseServings : 1
  const isSourceOnly = Boolean(recipe && (!recipe.ingredients?.length || !recipe.steps?.length))
  const sourceDomain = getSourceDomain(recipe?.sourceUrl)
  const cookCount = formatCookCount(recipe?.cookCount ?? 0)

  return (
    <div className="mx-auto w-full max-w-xl pb-[calc(96px+env(safe-area-inset-bottom))]">
      <div className="relative h-[270px] overflow-hidden">
        {recipe ? <RecipeHero recipe={recipe} /> : <div className="absolute inset-0 bg-sage-100" />}
        <div className="absolute inset-x-3.5 top-3.5 flex justify-between">
          <button type="button" aria-label="Retour" onClick={() => navigate(-1)} className={roundButton}>
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          {recipe && canEdit ? (
            <div className="flex gap-2">
              <button
                type="button"
                aria-pressed={isFavorite}
                aria-label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                aria-disabled={favoriteMutation.isPending}
                onClick={() => {
                  if (favoriteMutation.isPending) return
                  favoriteMutation.mutate(!isFavorite)
                }}
                className={clsx(roundButton, 'text-rose-700')}
              >
                <Heart size={21} aria-hidden="true" fill={isFavorite ? 'currentColor' : 'none'} />
              </button>
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button type="button" aria-label="Plus d'actions" className={roundButton}>
                    <MoreVertical size={20} aria-hidden="true" />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="end"
                    sideOffset={6}
                    className="z-50 min-w-[200px] rounded-xl border border-sage-200 bg-white p-1 shadow-[0_12px_32px_rgba(15,23,42,0.16)]"
                  >
                    <DropdownMenu.Item className={menuItem} onSelect={() => navigate(`/recipes/${id}/edit`)}>
                      <Pencil size={16} aria-hidden="true" /> Modifier
                    </DropdownMenu.Item>
                    <DropdownMenu.Separator className="my-1 h-px bg-sage-100" />
                    <DropdownMenu.Item
                      className={clsx(menuItem, 'text-red-700 hover:bg-red-50 focus:bg-red-50')}
                      onSelect={() => setDeleteConfirmOpen(true)}
                    >
                      <Trash2 size={16} aria-hidden="true" /> Supprimer
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </div>
          ) : null}
        </div>
      </div>

      <section className="relative -mt-7 rounded-t-3xl bg-white px-[18px] pt-[18px] pb-4">
        {recipeQuery.isPending ? (
          <div className="flex items-center gap-2 py-6 text-sm text-sage-700">
            <Preloader />
            <span>Chargement de la recette…</span>
          </div>
        ) : null}

        {recipeQuery.isError ? (
          <div className="py-6">
            <h1 className="text-lg font-semibold text-sage-900">Impossible de charger la recette</h1>
            <p className="mt-1 text-sm text-sage-700">{recipeQuery.error?.message}</p>
          </div>
        ) : null}

        {recipe ? (
          <>
            {recipe.categories?.length ? (
              <ul className="flex flex-wrap items-center gap-1.5">
                {recipe.categories.map((category) => (
                  <li
                    key={category.id}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sage-100 px-2.5 py-[3px] text-xs font-medium text-sage-700"
                  >
                    <span
                      aria-hidden="true"
                      className="size-2 rounded-full"
                      style={{ background: category.color || '#94a3b8' }}
                    />
                    {category.name}
                  </li>
                ))}
              </ul>
            ) : null}
            <h1 className="mt-2.5 text-[23px]/[29px] font-semibold tracking-[-0.01em] text-sage-900">{recipe.title}</h1>
            <p className="mt-2 text-[13px] text-sage-500">
              {cookCount}
              {sourceDomain ? (
                <>
                  {' · '}
                  <a
                    href={recipe.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center font-medium text-terracotta-700 underline underline-offset-2 hover:text-terracotta-800"
                  >
                    {sourceDomain}
                    <ArrowUpRight size={13} aria-hidden="true" />
                    <span className="sr-only"> (ouvre le site de la recette)</span>
                  </a>
                </>
              ) : null}
            </p>
          </>
        ) : null}
      </section>

      {recipe && isSourceOnly ? (
        <div className="px-[18px] pt-2">
          <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertTriangle size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Recette incomplète</p>
              <p className="mt-1 text-amber-800">
                Les ingrédients et/ou la préparation n'ont pas pu être récupérés automatiquement.
              </p>
              {recipe.sourceUrl ? (
                <a
                  href={recipe.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block font-semibold text-terracotta-700 underline underline-offset-2"
                >
                  Voir la recette complète sur le site
                </a>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {recipe && !isSourceOnly ? (
        <>
          <RecipeFacts recipe={recipe} />

          <div
            role="tablist"
            aria-label="Sections de la fiche"
            className="sticky top-0 z-10 flex gap-1.5 border-b border-sage-200 bg-sage-50/96 px-[18px] py-2.5 backdrop-blur"
          >
            {TABS.map((item) => {
              const isActive = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={item.id}
                  onClick={() => setTab(item.id)}
                  className={clsx(
                    'min-h-10 flex-1 rounded-xl border text-[13px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta-700 focus-visible:ring-offset-1',
                    isActive
                      ? 'border-sage-900 bg-sage-900 font-semibold text-white'
                      : 'border-sage-200 bg-white font-medium text-sage-700 hover:bg-sage-100',
                  )}
                >
                  {item.label}
                </button>
              )
            })}
          </div>

          {tab === 'ingredients' ? (
            <IngredientsTab recipe={recipe} servings={servings} onServingsChange={setTargetServings} ratio={ratio} />
          ) : null}
          {tab === 'preparation' ? <StepsTab recipe={recipe} ratio={ratio} /> : null}
          {tab === 'nutrition' ? <NutritionTab recipe={recipe} /> : null}
        </>
      ) : null}

      {recipe ? (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-sage-200 bg-white">
          <div className="mx-auto flex max-w-xl gap-2 px-[18px] pt-3 pb-[max(24px,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setPlannerOpen(true)}
              className="h-[50px] flex-1 rounded-2xl bg-terracotta-700 text-[15px] font-semibold text-white transition hover:bg-terracotta-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta-700 focus-visible:ring-offset-2"
            >
              Ajouter au planning
            </button>
            {canEdit ? (
              <Link
                to={`/recipes/${id}/edit`}
                aria-label="Modifier la recette"
                className="flex size-[50px] flex-none items-center justify-center rounded-2xl border border-sage-200 bg-white text-sage-700 transition hover:bg-sage-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta-700"
              >
                <Pencil size={20} aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      <UndoSnackbar
        notice={notice}
        onDismiss={() => setNotice(null)}
        className="fixed inset-x-4 bottom-[calc(86px+max(24px,env(safe-area-inset-bottom)))] z-30 mx-auto max-w-lg"
      />

      {recipe ? (
        <AddToPlanningSheet
          opened={plannerOpen}
          recipe={recipe}
          onClose={() => setPlannerOpen(false)}
          onConfirm={addToPlanning}
        />
      ) : null}

      <Sheet opened={deleteConfirmOpen} onBackdropClick={() => setDeleteConfirmOpen(false)} title="Supprimer cette recette">
        <div className="p-4">
          <p className="text-base font-semibold text-sage-900">Supprimer cette recette ?</p>
          <p className="mt-1 text-sm text-sage-700">Cette action est définitive et ne peut pas être annulée.</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDeleteConfirmOpen(false)}
              className="h-12 rounded-2xl border border-sage-200 bg-white text-[15px] font-medium text-sage-700"
            >
              Annuler
            </button>
            <button
              type="button"
              disabled={deleteRecipeMutation.isPending}
              onClick={() => {
                setDeleteConfirmOpen(false)
                deleteRecipeMutation.mutate(recipe.id)
              }}
              className="h-12 rounded-2xl bg-red-700 text-[15px] font-semibold text-white disabled:opacity-50"
            >
              {deleteRecipeMutation.isPending ? 'Suppression…' : 'Supprimer'}
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}
