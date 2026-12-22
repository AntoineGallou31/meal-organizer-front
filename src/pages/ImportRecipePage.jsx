import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, LoaderCircle } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import ImportReview from '../components/recipes/ImportReview'
import { Block, Button, List, ListInput, ListItem, Navbar, Page } from '../components/ui'
import { api } from '../lib/api'

export default function ImportRecipePage() {
  const [searchParams] = useSearchParams()
  const initialUrl = searchParams.get('url') ?? ''
  const shouldAutoRead = searchParams.get('autoImport') === '1' && initialUrl.length > 0
  const [url, setUrl] = useState(initialUrl)
  const navigate = useNavigate()
  // Lien partagé : la page est lue tout de suite. `attempt` permet de relire le même lien.
  const [request, setRequest] = useState(() => (shouldAutoRead ? { url: initialUrl, attempt: 0 } : null))

  // Lit la page seulement : la recette est ajoutée depuis l'écran de vérification
  const previewQuery = useQuery({
    queryKey: ['import-preview', request],
    queryFn: () => api.previewImport(request.url),
    enabled: request !== null,
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
  })
  const isReading = previewQuery.isFetching

  const handleSubmit = (event) => {
    event.preventDefault()
    setRequest((prev) => ({ url: url.trim(), attempt: (prev?.attempt ?? 0) + 1 }))
  }

  const closePreview = () => setRequest(null)

  const preview = request ? previewQuery.data : null
  const error = request ? previewQuery.error : null
  const duplicate = error?.details?.code === 'DUPLICATE_IMPORTED_RECIPE' ? error.details.details : null

  return (
    <Page>
      <Navbar
        title={preview ? 'Vérifier la recette' : 'Importer une recette'}
        subtitle={preview ? "Rien n'est encore enregistré" : undefined}
        left={
          <Button
            clear
            small
            onClick={() => (preview ? closePreview() : navigate('/recipes'))}
            title="Retour"
          >
            <ChevronLeft size={30} />
          </Button>
        }
      />

      {preview ? (
        <ImportReview preview={preview} onCancel={closePreview} />
      ) : (
        <Block className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-cream-200">
          <p className="text-sm font-semibold text-sage-900">Import par lien</p>
          <p className="mt-1 text-sm text-sage-700">
            Collez l'adresse de la recette. Vous vérifierez la fiche avant de l'ajouter.
          </p>

          <form onSubmit={handleSubmit}>
            <ListInput
              type="url"
              required
              aria-label="Adresse de la recette"
              placeholder="https://..."
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />

            <div className="mt-3">
              <Button type="submit" large className="w-full" disabled={isReading}>
                <span className="inline-flex items-center gap-2">
                  {isReading ? <LoaderCircle size={16} className="animate-spin" /> : null}
                  {isReading ? 'Lecture de la page...' : 'Lire la recette'}
                </span>
              </Button>
            </div>
            {isReading ? (
              <p className="mt-2 text-center text-xs text-sage-700">Quelques secondes, jusqu'à 45 pour certains sites.</p>
            ) : null}
          </form>
        </Block>
      )}

      {duplicate ? (
        <Block className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
          <div className="space-y-2">
            <p className="text-sm font-semibold text-amber-900">Recette déjà importée</p>
            <p className="text-sm text-amber-800">
              Ce lien a déjà été importé sous le titre « {duplicate.title} ».
            </p>
          </div>

          <div className="mt-4 grid gap-2 md:grid-cols-2">
            <Button tonal type="button" onClick={closePreview}>
              Fermer
            </Button>
            <Button type="button" onClick={() => navigate(`/recipes/${duplicate.existingRecipeId}`)}>
              Voir la recette
            </Button>
          </div>
        </Block>
      ) : null}

      {error && !duplicate ? (
        <List inset strong>
          <ListItem title="Impossible de lire la recette" footer={error.message} />
        </List>
      ) : null}
    </Page>
  )
}
