import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { Check, ChevronLeft, Copy, LogOut } from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'
import ErrorState from '../components/ErrorState'
import { FOCUS_RING, ROUND_BUTTON_CLASS } from '../components/recipes/styles'
import { Preloader, Sheet } from '../components/ui'
import { api } from '../lib/api'
import { getWriteErrorMessage } from '../lib/recipes'
import { getPersonalLink, signOut, useSession } from '../lib/session'

const USERS_KEY = ['users']

const secondaryButton = clsx(
  'h-11 rounded-2xl border border-sage-200 bg-white px-4 text-sm font-semibold text-sage-900 transition hover:bg-sage-50 disabled:opacity-50',
  FOCUS_RING,
)

// Lien d'un invité, montré juste après sa création : il n'est pas gardé en clair
function GuestLink({ guest }) {
  const [copied, setCopied] = useState(false)
  const link = getPersonalLink(guest.code)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      // Copie refusée par le navigateur : le lien reste affiché et sélectionnable
    }
  }

  return (
    <div role="status" className="mt-3 rounded-2xl border border-terracotta-200 bg-terracotta-50 p-4">
      <p className="text-sm font-semibold text-sage-900">Lien de {guest.name}</p>
      <p className="mt-1 text-sm break-all text-sage-900 select-all">{link}</p>
      <p className="mt-2 text-xs text-sage-700">Copiez-le maintenant, il ne sera plus affiché ensuite.</p>
      <button
        type="button"
        onClick={copy}
        className={clsx(
          'mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-terracotta-700 text-sm font-semibold text-white transition hover:bg-terracotta-800 focus-visible:ring-offset-2',
          FOCUS_RING,
        )}
      >
        {copied ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
        {copied ? 'Lien copié' : 'Copier le lien'}
      </button>
    </div>
  )
}

function GuestsSection() {
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  // Invité dont le lien vient d'être créé
  const [shownGuest, setShownGuest] = useState(null)
  const [guestToRemove, setGuestToRemove] = useState(null)

  const usersQuery = useQuery({ queryKey: USERS_KEY, queryFn: api.getUsers })
  const guests = (usersQuery.data ?? []).filter((user) => !user.isOwner)

  const showLink = (guest) => {
    setShownGuest(guest)
    setName('')
    queryClient.invalidateQueries({ queryKey: USERS_KEY })
  }
  const createMutation = useMutation({ mutationFn: api.createGuest, onSuccess: showLink })
  const renewMutation = useMutation({ mutationFn: api.renewGuestLink, onSuccess: showLink })
  const removeMutation = useMutation({
    mutationFn: api.removeGuest,
    onSuccess: (_data, id) => {
      setGuestToRemove(null)
      if (shownGuest?.id === id) setShownGuest(null)
      queryClient.invalidateQueries({ queryKey: USERS_KEY })
    },
  })
  const writeError = createMutation.error ?? renewMutation.error

  return (
    <section aria-labelledby="guests-title" className="pt-7">
      <h2 id="guests-title" className="text-[17px]/6 font-semibold text-sage-900">
        Invités
      </h2>
      <p className="mt-1 text-sm text-sage-700">
        Chaque invité a son propre planning. Il voit vos recettes, sans pouvoir les modifier.
      </p>

      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          renewMutation.reset()
          if (name.trim()) createMutation.mutate(name.trim())
        }}
      >
        <input
          type="text"
          aria-label="Prénom de l'invité"
          placeholder="Prénom"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={40}
          className="h-11 min-w-0 flex-1 rounded-2xl border border-sage-200 bg-white px-4 text-base text-sage-900 outline-none focus-visible:border-sage-500 focus-visible:ring-2 focus-visible:ring-terracotta-700/30"
        />
        <button type="submit" disabled={!name.trim() || createMutation.isPending} className={secondaryButton}>
          Créer un lien
        </button>
      </form>
      {writeError ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {getWriteErrorMessage(writeError)}
        </p>
      ) : null}

      {shownGuest ? <GuestLink key={shownGuest.code} guest={shownGuest} /> : null}

      {usersQuery.isPending ? (
        <div role="status" className="pt-4">
          <Preloader />
          <span className="sr-only">Chargement des invités…</span>
        </div>
      ) : usersQuery.isError ? (
        <div className="pt-4">
          <ErrorState message="Impossible de charger les invités" onRetry={() => usersQuery.refetch()} />
        </div>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {guests.map((guest) => (
            <li key={guest.id} className="rounded-2xl border border-sage-200 bg-white p-3.5">
              <p className="truncate text-[15px] font-semibold text-sage-900">{guest.name}</p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={renewMutation.isPending}
                  onClick={() => {
                    createMutation.reset()
                    renewMutation.mutate(guest.id)
                  }}
                  className={secondaryButton}
                >
                  Nouveau lien
                </button>
                <button
                  type="button"
                  onClick={() => {
                    removeMutation.reset()
                    setGuestToRemove(guest)
                  }}
                  className={clsx(secondaryButton, 'text-red-700')}
                >
                  Retirer
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Sheet opened={guestToRemove != null} onBackdropClick={() => setGuestToRemove(null)} title="Retirer cet invité">
        <div className="p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
          <p className="text-base font-semibold text-sage-900">Retirer {guestToRemove?.name} ?</p>
          <p className="mt-1 text-sm text-sage-700">
            Son lien ne marchera plus et son planning sera supprimé. Le vôtre ne change pas.
          </p>
          {removeMutation.isError ? (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {getWriteErrorMessage(removeMutation.error)}
            </p>
          ) : null}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setGuestToRemove(null)} className={secondaryButton}>
              Annuler
            </button>
            <button
              type="button"
              disabled={removeMutation.isPending}
              onClick={() => removeMutation.mutate(guestToRemove.id)}
              className={clsx('h-11 rounded-2xl bg-red-700 text-sm font-semibold text-white disabled:opacity-50', FOCUS_RING)}
            >
              {removeMutation.isPending ? 'Retrait…' : 'Retirer'}
            </button>
          </div>
        </div>
      </Sheet>
    </section>
  )
}

export default function AccountPage() {
  const navigate = useNavigate()
  const { user } = useSession()

  if (!user?.authEnabled) return <Navigate to="/recipes" replace />

  return (
    <div className="mx-auto w-full max-w-xl px-4 pt-4 pb-6">
      <header className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Retour"
          onClick={() => navigate('/recipes')}
          className={clsx(ROUND_BUTTON_CLASS, FOCUS_RING)}
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <h1 className="min-w-0 truncate text-[22px]/[30px] font-semibold tracking-[-0.01em] text-sage-900">{user.name}</h1>
      </header>

      {user.isOwner ? <GuestsSection /> : null}

      <button
        type="button"
        onClick={signOut}
        className={clsx(secondaryButton, 'mt-8 flex w-full items-center justify-center gap-2')}
      >
        <LogOut size={17} aria-hidden="true" />
        Se déconnecter
      </button>
      <p className="mt-2 text-center text-xs text-sage-500">Pour revenir, il faudra votre lien personnel.</p>
    </div>
  )
}
