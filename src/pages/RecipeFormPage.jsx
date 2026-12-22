import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, LoaderCircle } from 'lucide-react'
import {
  Block,
  BlockTitle,
  Button,
  Fab,
  List,
  ListInput,
  ListItem,
  Navbar,
  Page,
  Preloader,
} from '../components/ui'
import { useNavigate, useParams } from 'react-router-dom'
import IngredientsCheck from '../components/recipes/IngredientsCheck'
import { useIngredientsAnalysis } from '../hooks/useIngredientsAnalysis'
import { api } from '../lib/api'
import { COMPLETE_WITH, DISH_TYPES } from '../lib/dishType'
import { toLines } from '../lib/importReview'
import { getSavedCorrections, toCorrectionList } from '../lib/nutrition'
import { PROTEIN_CATEGORIES } from '../lib/protein'
import { MONTHS } from '../lib/seasonality'

// Valeur du champ « Contient du gluten » : '' tant que ce n'est pas précisé
const glutenToField = (value) => (typeof value === 'boolean' ? String(value) : '')
const fieldToGluten = (value) => (value === '' ? null : value === 'true')

const toggleClassName = (checked) =>
  [
    'rounded-2xl border px-3 py-3 text-sm font-medium transition',
    checked
      ? 'border-blue-400 bg-blue-100 text-blue-800'
      : 'border-cream-200 bg-white text-sage-700 active:bg-cream-100',
  ].join(' ')

function recipeToFormDefaults(recipe) {
  if (!recipe) {
    return {
      title: '',
      imageUrl: '',
      servings: '',
      sourceUrl: '',
      ingredientsText: '',
      stepsText: '',
    }
  }

  return {
    title: recipe.title ?? '',
    imageUrl: recipe.imageUrl ?? '',
    servings: recipe.servings ?? '',
    sourceUrl: recipe.sourceUrl ?? '',
    ingredientsText: (recipe.ingredients ?? []).join('\n'),
    stepsText: (recipe.steps ?? []).join('\n'),
  }
}

function formToPayload(formData, { categories = [], selectedCategoryIds = [] } = {}) {
  const title = String(formData.get('title') ?? '').trim()
  const imageUrl = String(formData.get('imageUrl') ?? '').trim()
  const servings = String(formData.get('servings') ?? '').trim()
  const sourceUrl = String(formData.get('sourceUrl') ?? '').trim()
  const ingredientsText = String(formData.get('ingredientsText') ?? '')
  const stepsText = String(formData.get('stepsText') ?? '')

  const primaryCategoryId = selectedCategoryIds[0] ?? null
  const primaryCategory = primaryCategoryId
    ? categories.find((category) => category.id === primaryCategoryId) ?? null
    : null

  return {
    title,
    imageUrl: imageUrl || null,
    servings: servings === '' ? null : Number(servings),
    sourceUrl: sourceUrl || null,
    ingredients: ingredientsText
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean),
    steps: stepsText
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean),
    category: primaryCategory?.name ?? null,
    categories: primaryCategory ? [primaryCategory.name] : [],
    months: [],
  }
}

function RecipeFormFields({
  id,
  isEdit,
  recipe,
  categories,
  categoriesQuery,
  queryClient,
  navigate,
}) {
  const [selectedCategoryIds, setSelectedCategoryIds] = useState(() =>
    isEdit ? (recipe?.categories ?? []).map((category) => category.id) : [],
  )
  const [categoryError, setCategoryError] = useState('')
  const [selectedMonths, setSelectedMonths] = useState(() =>
    isEdit ? (recipe?.months ?? []).filter((month) => typeof month === 'string') : [],
  )

  const initialDishType = (isEdit ? recipe?.dishType : null) ?? ''
  const initialCompleteWith = (isEdit ? recipe?.completeWith : null) ?? []
  const [dishType, setDishType] = useState(initialDishType)
  const [completeWith, setCompleteWith] = useState(initialCompleteWith)

  const initialProtein = (isEdit ? recipe?.proteinCategory : null) ?? ''
  const initialGluten = glutenToField(isEdit ? recipe?.containsGluten : null)
  const initialVariant = (isEdit ? recipe?.glutenFreeVariant : null) ?? ''
  const initialVerified = Boolean(isEdit && recipe?.verified)
  const [proteinCategory, setProteinCategory] = useState(initialProtein)
  const [gluten, setGluten] = useState(initialGluten)
  const [glutenFreeVariant, setGlutenFreeVariant] = useState(initialVariant)
  const [verified, setVerified] = useState(initialVerified)

  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      if (isEdit) {
        const updatedRecipe = await api.updateRecipe(id, payload)
        await api.setRecipeCategories(id, selectedCategoryIds)
        return api.getRecipeById(updatedRecipe.id)
      }
      return api.createRecipe(
        selectedCategoryIds.length > 0
          ? { ...payload, categoryIds: selectedCategoryIds }
          : payload,
      )
    },
    onSuccess: (savedRecipe) => {
      queryClient.invalidateQueries({ queryKey: ['recipes'] })
      queryClient.invalidateQueries({ queryKey: ['recipe-suggestions'] })
      if (isEdit) {
        queryClient.invalidateQueries({ queryKey: ['recipe', id] })
      }
      navigate(`/recipes/${savedRecipe.id}`, { replace: true })
    },
  })

  const defaultValues = recipeToFormDefaults(isEdit ? recipe : null)
  const [ingredientsText, setIngredientsText] = useState(defaultValues.ingredientsText)
  const [servingsText, setServingsText] = useState(String(defaultValues.servings))
  const [corrections, setCorrections] = useState(() => getSavedCorrections(isEdit ? recipe : null))
  const ingredients = toLines(ingredientsText)
  const servings = Number(servingsText)
  const analysis = useIngredientsAnalysis({
    ingredients,
    servings: Number.isInteger(servings) && servings > 0 ? servings : null,
    corrections,
    // Le type de plat n'est rempli que pour les plats : les autres n'ont pas les mêmes repères
    isMeal: Boolean(dishType),
  })
  // Une recette sans ingrédients reste possible, un calcul incomplet non
  const canSave = analysis.status === 'ready' || analysis.status === 'empty'

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!canSave || saveMutation.isPending) return
    if (isEdit && selectedCategoryIds.length === 0) {
      setCategoryError('Selectionne au moins une categorie.')
      return
    }
    setCategoryError('')
    const payload = formToPayload(new FormData(event.currentTarget), {
      categories,
      selectedCategoryIds,
    })
    const dishTypeChanged =
      dishType !== initialDishType ||
      [...completeWith].sort().join() !== [...initialCompleteWith].sort().join()
    const glutenChanged =
      gluten !== initialGluten || (gluten === 'true' && glutenFreeVariant.trim() !== initialVariant)
    saveMutation.mutate({
      ...payload,
      months: selectedMonths,
      ingredientCorrections: toCorrectionList(corrections, ingredients),
      checkNutrition: true,
      ...(dishTypeChanged ? { dishType: dishType || null, completeWith } : {}),
      ...(proteinCategory !== initialProtein ? { proteinCategory: proteinCategory || null } : {}),
      ...(glutenChanged
        ? {
            containsGluten: fieldToGluten(gluten),
            glutenFreeVariant: gluten === 'true' ? glutenFreeVariant.trim() || null : null,
          }
        : {}),
      // Envoyé seulement s'il change : l'API date la vérification du moment
      ...(verified !== initialVerified ? { verified } : {}),
    })
  }

  const handleCategoryChange = (event) => {
    setCategoryError('')
    setSelectedCategoryIds(event.target.value ? [event.target.value] : [])
  }

  const toggleCompleteWith = (value) => {
    setCompleteWith((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value],
    )
  }

  const toggleMonth = (monthValue) => {
    setSelectedMonths((prev) =>
      prev.includes(monthValue)
        ? prev.filter((month) => month !== monthValue)
        : [...prev, monthValue],
    )
  }

  return (
    <form onSubmit={handleSubmit}>
      <BlockTitle>Informations</BlockTitle>
      <List>
        <ListInput type="text" label="Titre" name="title" required defaultValue={defaultValues.title} />

        <ListInput type="number" label="Portions" name="servings" min="1" value={servingsText} onChange={(event) => setServingsText(event.target.value)} />

        <ListInput
          type="url"
          label="URL image"
          name="imageUrl"
          placeholder="https://..."
          defaultValue={defaultValues.imageUrl}
        />

        <ListInput
          type="url"
          label="URL source (optionnel)"
          name="sourceUrl"
          placeholder="https://..."
          defaultValue={defaultValues.sourceUrl}
        />

        <ListInput
          type="textarea"
          label="Ingrédients (1 ligne = 1 ingrédient)"
          name="ingredientsText"
          value={ingredientsText}
          onChange={(event) => setIngredientsText(event.target.value)}
          inputClassName="min-h-28"
        />

        <ListInput
          type="textarea"
          label="Étapes (1 ligne = 1 étape)"
          name="stepsText"
          defaultValue={defaultValues.stepsText}
          inputClassName="min-h-36"
        />
      </List>

      <IngredientsCheck analysis={analysis} corrections={corrections} onChange={setCorrections} />

      <BlockTitle>Catégories</BlockTitle>

      {categoriesQuery.isLoading ? (
        <Block className="flex items-center gap-2 py-3 text-sm text-gray-600">
          <Preloader />
          <span>Chargement des catégories...</span>
        </Block>
      ) : null}

      {categoriesQuery.isError ? (
        <List inset strong>
          <ListItem title="Impossible de charger les catégories" footer={categoriesQuery.error?.message} />
        </List>
      ) : null}

      {!categoriesQuery.isLoading && !categoriesQuery.isError ? (
        <List>
          <ListInput
            type="select"
            label="Catégorie"
            value={selectedCategoryIds[0] ?? ''}
            onChange={handleCategoryChange}
          >
            <option value="">Sélectionner une catégorie</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </ListInput>
        </List>
      ) : null}

      {categoryError ? (
        <List inset strong>
          <ListItem className="text-red-700" title={categoryError} />
        </List>
      ) : null}

      <BlockTitle>Type de plat</BlockTitle>
      <List>
        <ListInput
          type="select"
          label="Type de plat (optionnel)"
          value={dishType}
          onChange={(event) => setDishType(event.target.value)}
        >
          <option value="">Non précisé</option>
          {DISH_TYPES.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </ListInput>
      </List>

      {dishType === 'accompagnement' ? (
        <>
          <BlockTitle>À compléter avec</BlockTitle>
          <div className="grid grid-cols-3 gap-2 px-4 pb-2">
            {COMPLETE_WITH.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => toggleCompleteWith(item.value)}
                aria-pressed={completeWith.includes(item.value)}
                className={toggleClassName(completeWith.includes(item.value))}
              >
                {item.label}
              </button>
            ))}
          </div>
        </>
      ) : null}

      <BlockTitle>Protéine et gluten</BlockTitle>
      <List>
        <ListInput
          type="select"
          label="Protéine principale (optionnel)"
          value={proteinCategory}
          onChange={(event) => setProteinCategory(event.target.value)}
        >
          <option value="">Non précisée</option>
          {PROTEIN_CATEGORIES.map((protein) => (
            <option key={protein.value} value={protein.value}>
              {protein.label}
            </option>
          ))}
        </ListInput>

        <ListInput
          type="select"
          label="Contient du gluten"
          value={gluten}
          onChange={(event) => setGluten(event.target.value)}
        >
          <option value="">Non précisé</option>
          <option value="false">Non</option>
          <option value="true">Oui</option>
        </ListInput>

        {gluten === 'true' ? (
          <ListInput
            type="text"
            label="Variante sans gluten pour Sophie (optionnel)"
            placeholder="Ex. quinoa à la place de la semoule"
            value={glutenFreeVariant}
            onChange={(event) => setGlutenFreeVariant(event.target.value)}
          />
        ) : null}
      </List>

      <BlockTitle>Mois de disponibilité (optionnel)</BlockTitle>
      <div className="grid grid-cols-3 gap-2 px-4 pb-2">
        {MONTHS.map((month) => {
          const checked = selectedMonths.includes(month.value)

          return (
            <button
              key={month.id}
              type="button"
              onClick={() => toggleMonth(month.value)}
              aria-pressed={checked}
              className={toggleClassName(checked)}
            >
              {month.label}
            </button>
          )
        })}
      </div>

      <label className="flex items-center gap-3 px-4 py-3 text-sm font-semibold text-sage-800">
        <input
          type="checkbox"
          className="size-5 accent-sage-700"
          checked={verified}
          onChange={(event) => setVerified(event.target.checked)}
        />
        Recette vérifiée
      </label>

      {analysis.status === 'blocked' || analysis.status === 'error' ? (
        <p id="recipe-nutrition" className="px-4 pt-3 text-sm font-semibold text-red-800">
          Avant d'enregistrer, corrigez les ingrédients signalés dans « Détail du calcul ».
        </p>
      ) : null}
      {saveMutation.isError ? (
        <List inset strong>
          <ListItem title="La recette n'a pas été enregistrée" footer={saveMutation.error?.message} />
        </List>
      ) : null}

      <Block className="grid grid-cols-2 gap-2">
        <Button tonal type="button" large disabled={saveMutation.isPending} onClick={() => navigate(isEdit ? `/recipes/${id}` : '/recipes')}>
          Annuler
        </Button>
        <Button type="submit" large disabled={!canSave || saveMutation.isPending} aria-describedby="recipe-nutrition">
          <span className="inline-flex items-center gap-2">
            {saveMutation.isPending ? <LoaderCircle size={16} className="animate-spin" /> : null}
            {isEdit ? 'Enregistrer' : 'Créer'}
          </span>
        </Button>
      </Block>
    </form>
  )
}

export default function RecipeFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const recipeQuery = useQuery({
    queryKey: ['recipe', id],
    queryFn: () => api.getRecipeById(id),
    enabled: isEdit,
  })

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.getCategories(false),
  })

  const subtitle = useMemo(
    () => (isEdit ? 'Modifier une recette existante' : 'Créer une recette à la main'),
    [isEdit],
  )

  return (
    <Page>
      <Navbar
        title={isEdit ? 'Modifier la recette' : 'Nouvelle recette'}
        subtitle={subtitle}
        left={
          <Button clear small onClick={() => navigate(isEdit ? `/recipes/${id}` : '/recipes')} title="Retour">
            <ChevronLeft size={30} />
          </Button>
        }
      />

      {isEdit && recipeQuery.isLoading ? (
        <Block className="flex items-center justify-center gap-2 py-8 text-sm text-gray-600">
          <Preloader />
          <span>Chargement de la recette...</span>
        </Block>
      ) : null}

      {isEdit && recipeQuery.isError ? (
        <List inset strong>
          <ListItem title="Impossible de charger la recette" footer={recipeQuery.error?.message} />
        </List>
      ) : null}

      {!isEdit || recipeQuery.data ? (
        <RecipeFormFields
          key={isEdit ? recipeQuery.data?.id ?? id : 'new'}
          id={id}
          isEdit={isEdit}
          recipe={recipeQuery.data}
          categories={(categoriesQuery.data ?? [])}
          categoriesQuery={categoriesQuery}
          queryClient={queryClient}
          navigate={navigate}
        />
      ) : null}

    </Page>
  )
}
