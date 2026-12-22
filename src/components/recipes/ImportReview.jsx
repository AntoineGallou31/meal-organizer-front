import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ExternalLink, LoaderCircle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useIngredientsAnalysis } from '../../hooks/useIngredientsAnalysis'
import { api } from '../../lib/api'
import { COMPLETE_WITH, DISH_TYPES } from '../../lib/dishType'
import {
  formToRecipe,
  getKind,
  getMissingFields,
  needsProtein,
  previewToForm,
  toLines,
  versionToForm,
} from '../../lib/importReview'
import { toCorrectionList } from '../../lib/nutrition'
import { PROTEIN_CATEGORIES } from '../../lib/protein'
import { MONTHS } from '../../lib/seasonality'
import { Block, BlockTitle, Button, List, ListInput, ListItem } from '../ui'
import IngredientsCheck from './IngredientsCheck'

const VERSION_LABELS = {
  household: 'Version pour 4',
  site: 'Quantités du site',
}

const toggleClassName = (checked) =>
  [
    'rounded-2xl border px-3 py-3 text-sm font-medium transition',
    checked
      ? 'border-blue-400 bg-blue-100 text-blue-800'
      : 'border-cream-200 bg-white text-sage-700 active:bg-cream-100',
  ].join(' ')

// « À remplir » si le champ obligatoire est vide, sinon « À vérifier » s'il a été deviné
function FieldLabel({ text, missing, check }) {
  return (
    <>
      <span className="inline-flex flex-wrap items-center gap-2">
        {text}
        {missing ? (
          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">À remplir</span>
        ) : null}
        {!missing && check ? (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">À vérifier</span>
        ) : null}
      </span>
      {check ? <span className="mt-1 block text-xs font-normal text-sage-700">{check}</span> : null}
    </>
  )
}

function Notice({ title, lines }) {
  return (
    <Block className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <p className="flex items-center gap-2 font-semibold">
        <AlertTriangle size={16} aria-hidden="true" className="shrink-0" /> {title}
      </p>
      <ul className="mt-1 list-disc pl-5">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </Block>
  )
}

// Écran de vérification obligatoire : rien n'est enregistré avant « J'ai vérifié, ajouter »
export default function ImportReview({ preview, onCancel }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [form, setForm] = useState(() => previewToForm(preview))
  const [version, setVersion] = useState('household')
  // Modifications faites dans l'autre version, gardées si on y revient
  const [drafts, setDrafts] = useState({})
  // Aliments et poids corrigés, par texte d'ingrédient
  const [corrections, setCorrections] = useState({})

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.getCategories(false),
  })
  const categories = (categoriesQuery.data ?? []).filter((category) => !category.is_default)

  const kind = getKind(preview, form.categoryId)
  const isMeal = kind === 'plat'
  const missing = getMissingFields(form, kind)
  const missingLabels = Object.values(missing)
  const checks = preview.checks ?? {}
  const changes = preview[version]?.changes ?? []

  const ingredients = toLines(form.ingredientsText)
  const servings = Number.isInteger(Number(form.servings)) && Number(form.servings) > 0 ? Number(form.servings) : null
  const analysis = useIngredientsAnalysis({ ingredients, servings, corrections, isMeal })
  // Le calcul nutritionnel doit être complet pour ajouter la recette
  const nutritionMessage = {
    blocked: "Nutrition : corrigez les ingrédients signalés en rouge dans « Détail du calcul ».",
    error: 'Nutrition : le calcul a échoué, réessayez dans « Détail du calcul ».',
  }[analysis.status]
  const canSave = missingLabels.length === 0 && analysis.status === 'ready'

  const saveMutation = useMutation({
    mutationFn: () =>
      api.createRecipe({
        ...formToRecipe(form, kind),
        ingredientCorrections: toCorrectionList(corrections, ingredients),
        checkNutrition: true,
      }),
    onSuccess: (recipe) => {
      queryClient.invalidateQueries({ queryKey: ['recipes'] })
      queryClient.invalidateQueries({ queryKey: ['recipe-suggestions'] })
      queryClient.invalidateQueries({ queryKey: ['categories'] })
      navigate(`/recipes/${recipe.id}`, { replace: true })
    },
  })

  const update = (changesToApply) => setForm((prev) => ({ ...prev, ...changesToApply }))
  const field = (name) => ({
    value: form[name],
    onChange: (event) => update({ [name]: event.target.value }),
  })
  const toggle = (name, value) =>
    update({
      [name]: form[name].includes(value) ? form[name].filter((item) => item !== value) : [...form[name], value],
    })

  const getProposal = (name) => ({ gluten: '', glutenFreeVariant: '', ...versionToForm(preview[name]) })

  const switchVersion = (name) => {
    if (name === version) return
    const { servings: servingsText, ingredientsText, dishType, completeWith, proteinCategory, gluten, glutenFreeVariant } = form
    setDrafts((prev) => ({
      ...prev,
      [version]: { servings: servingsText, ingredientsText, dishType, completeWith, proteinCategory, gluten, glutenFreeVariant },
    }))
    update(drafts[name] ?? getProposal(name))
    setVersion(name)
  }

  const handleCategoryChange = (event) => {
    const categoryId = event.target.value
    const nextKind = getKind(preview, categoryId)
    const next = { categoryId }
    // Un plat reconnu à tort (dessert, soupe) reprend les quantités du site, si rien n'a été corrigé
    const untouched = form.ingredientsText === versionToForm(preview[version]).ingredientsText
    if (preview.site && nextKind !== kind && untouched) {
      const name = nextKind === 'plat' ? 'household' : nextKind === 'soupe' ? 'site' : 'original'
      Object.assign(next, versionToForm(preview[name]))
      setVersion(name)
    }
    update(next)
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!canSave || saveMutation.isPending) return
    saveMutation.mutate()
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {preview.blocked ? (
        <Notice
          title="La recette n'a pas pu être lue"
          lines={['Le site bloque la lecture, ou sa page est écrite d\'une façon que l\'app ne comprend pas. Remplissez la fiche à la main : le lien est gardé.']}
        />
      ) : null}
      {preview.warnings?.length ? <Notice title="Attention" lines={preview.warnings} /> : null}

      <BlockTitle>Informations</BlockTitle>
      {form.imageUrl ? (
        <img src={form.imageUrl} alt="" className="mx-4 mb-2 h-44 w-[calc(100%-2rem)] rounded-2xl object-cover" />
      ) : null}
      <List>
        <ListInput type="text" label={<FieldLabel text="Titre" missing={missing.title} />} {...field('title')} />
        <ListInput
          type="url"
          label={<FieldLabel text="Photo (adresse de l'image)" check={form.imageUrl ? '' : 'Aucune photo trouvée.'} />}
          placeholder="https://..."
          {...field('imageUrl')}
        />
        <ListInput type="url" label="Lien de la recette" placeholder="https://..." {...field('sourceUrl')} />
        <ListInput
          type="select"
          label={<FieldLabel text="Catégorie" missing={missing.category} check={checks.category} />}
          value={form.categoryId}
          onChange={handleCategoryChange}
        >
          <option value="">Choisir une catégorie</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </ListInput>
      </List>
      {categoriesQuery.isError ? (
        <List inset strong>
          <ListItem title="Impossible de charger les catégories" footer={categoriesQuery.error?.message} />
        </List>
      ) : null}
      {/^https?:\/\//.test(form.sourceUrl) ? (
        <a
          href={form.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="mx-4 my-2 inline-flex items-center gap-1 text-sm font-semibold text-sage-800 underline"
        >
          Ouvrir la page d'origine <ExternalLink size={14} aria-hidden="true" />
        </a>
      ) : null}

      <BlockTitle>Quantités</BlockTitle>
      {isMeal && preview.site ? (
        <div className="grid grid-cols-2 gap-2 px-4 pb-2">
          {Object.entries(VERSION_LABELS).map(([name, label]) => (
            <button
              key={name}
              type="button"
              onClick={() => switchVersion(name)}
              aria-pressed={version === name}
              className={toggleClassName(version === name)}
            >
              {label}
              {name === 'site' && preview.site.servings ? ` (${preview.site.servings} portions)` : ''}
            </button>
          ))}
        </div>
      ) : null}
      <List>
        <ListInput
          type="number"
          min="1"
          label={<FieldLabel text="Portions" missing={missing.servings} check={checks.servings} />}
          {...field('servings')}
        />
        <ListInput
          type="textarea"
          label={
            <FieldLabel
              text="Ingrédients (1 ligne = 1 ingrédient)"
              missing={missing.ingredients}
              check={changes.length ? 'La liste a été adaptée : voir les changements plus bas.' : ''}
            />
          }
          inputClassName="min-h-64"
          {...field('ingredientsText')}
        />
      </List>
      {changes.length ? (
        <Block className="rounded-2xl bg-white p-4 text-sm text-sage-800 ring-1 ring-cream-200">
          <p className="font-semibold text-sage-900">Changements par rapport au site</p>
          <ul className="mt-1 list-disc pl-5">
            {changes.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        </Block>
      ) : null}

      <IngredientsCheck analysis={analysis} corrections={corrections} onChange={setCorrections} />

      <BlockTitle>Préparation</BlockTitle>
      <List>
        <ListInput
          type="textarea"
          label={<FieldLabel text="Étapes (1 ligne = 1 étape)" missing={missing.steps} />}
          inputClassName="min-h-64"
          {...field('stepsText')}
        />
      </List>

      {isMeal ? (
        <>
          <BlockTitle>Type de plat et protéine</BlockTitle>
          <List>
            <ListInput
              type="select"
              label={<FieldLabel text="Type de plat" missing={missing.dishType} check={checks.dishType} />}
              {...field('dishType')}
            >
              <option value="">À choisir</option>
              {DISH_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </ListInput>
          </List>

          {form.dishType === 'accompagnement' ? (
            <>
              <div className="px-4 pb-2 pt-3 text-sm font-semibold text-sage-800">
                <FieldLabel text="À compléter avec" missing={missing.completeWith} check={checks.dishType} />
              </div>
              <div className="grid grid-cols-3 gap-2 px-4 pb-2">
                {COMPLETE_WITH.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => toggle('completeWith', item.value)}
                    aria-pressed={form.completeWith.includes(item.value)}
                    className={toggleClassName(form.completeWith.includes(item.value))}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </>
          ) : null}

          {needsProtein(form) ? (
            <List>
              <ListInput
                type="select"
                label={
                  <FieldLabel text="Protéine principale" missing={missing.proteinCategory} check={checks.proteinCategory} />
                }
                {...field('proteinCategory')}
              >
                <option value="">À choisir</option>
                {PROTEIN_CATEGORIES.map((protein) => (
                  <option key={protein.value} value={protein.value}>
                    {protein.label}
                  </option>
                ))}
              </ListInput>
            </List>
          ) : null}
        </>
      ) : null}

      <BlockTitle>Gluten</BlockTitle>
      <List>
        <ListInput
          type="select"
          label={<FieldLabel text="Contient du gluten" missing={missing.containsGluten} check={checks.containsGluten} />}
          {...field('gluten')}
        >
          <option value="">{isMeal ? 'À choisir' : 'Non précisé'}</option>
          <option value="false">Non</option>
          <option value="true">Oui</option>
        </ListInput>
        {form.gluten === 'true' ? (
          <ListInput
            type="text"
            label={
              <FieldLabel
                text="Variante sans gluten pour Sophie (optionnel)"
                check={form.glutenFreeVariant ? 'Proposée selon les ingrédients.' : ''}
              />
            }
            placeholder="Ex. quinoa à la place de la semoule"
            {...field('glutenFreeVariant')}
          />
        ) : null}
      </List>

      <BlockTitle>Saison</BlockTitle>
      <div className="px-4 pb-2 text-sm font-semibold text-sage-800">
        <FieldLabel text="Mois de saison" check={checks.months} />
      </div>
      <div className="grid grid-cols-3 gap-2 px-4 pb-2">
        {MONTHS.map((month) => (
          <button
            key={month.id}
            type="button"
            onClick={() => toggle('months', month.value)}
            aria-pressed={form.months.includes(month.value)}
            className={toggleClassName(form.months.includes(month.value))}
          >
            {month.label}
          </button>
        ))}
      </div>

      {missingLabels.length ? (
        <p id="import-missing" className="px-4 pt-3 text-sm font-semibold text-red-800">
          À remplir avant l'ajout : {missingLabels.join(', ')}.
        </p>
      ) : null}
      {nutritionMessage ? (
        <p id="import-nutrition" className="px-4 pt-3 text-sm font-semibold text-red-800">
          {nutritionMessage}
        </p>
      ) : null}
      {saveMutation.isError ? (
        <List inset strong>
          <ListItem title="La recette n'a pas été ajoutée" footer={saveMutation.error?.message} />
        </List>
      ) : null}

      <Block className="grid gap-2">
        <Button
          type="submit"
          large
          disabled={!canSave || saveMutation.isPending}
          aria-describedby="import-missing import-nutrition"
        >
          <span className="inline-flex items-center gap-2">
            {saveMutation.isPending ? <LoaderCircle size={16} className="animate-spin" /> : null}
            J'ai vérifié, ajouter
          </span>
        </Button>
        <Button tonal type="button" large disabled={saveMutation.isPending} onClick={onCancel}>
          Annuler
        </Button>
      </Block>
    </form>
  )
}
