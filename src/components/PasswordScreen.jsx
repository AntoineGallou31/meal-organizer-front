import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { unlock } from '../lib/access'
import { api } from '../lib/api'
import { FOCUS_RING } from './recipes/styles'

function getErrorMessage(error) {
  if (error?.status === 401) return 'Mot de passe incorrect'
  if (error instanceof TypeError) return 'Pas de connexion au serveur'
  return error?.message
}

export default function PasswordScreen() {
  const queryClient = useQueryClient()
  const [value, setValue] = useState('')
  const password = value.trim()

  // Les données déjà chargées ne restent pas en mémoire derrière cet écran
  useEffect(() => {
    queryClient.removeQueries()
  }, [queryClient])

  const mutation = useMutation({
    mutationFn: api.checkPassword,
    onSuccess: (_data, submitted) => unlock(submitted),
  })

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-6 py-10">
      <h1 className="text-[26px]/[34px] font-semibold tracking-[-0.02em] text-sage-900">Meal Organizer</h1>

      <form
        className="mt-6 flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          if (password && !mutation.isPending) mutation.mutate(password)
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-sage-700">Mot de passe</span>
          <input
            type="password"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            autoComplete="current-password"
            className="h-[50px] rounded-2xl border border-sage-200 bg-white px-4 text-base text-sage-900 outline-none focus-visible:border-sage-500 focus-visible:ring-2 focus-visible:ring-terracotta-700/30"
          />
        </label>
        {mutation.isError ? (
          <p role="alert" className="text-sm text-red-700">
            {getErrorMessage(mutation.error)}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={!password || mutation.isPending}
          className={clsx(
            'h-[50px] rounded-2xl bg-terracotta-700 text-[15px] font-semibold text-white transition hover:bg-terracotta-800 focus-visible:ring-offset-2 disabled:opacity-50',
            FOCUS_RING,
          )}
        >
          {mutation.isPending ? 'Vérification…' : 'Entrer'}
        </button>
      </form>
    </main>
  )
}
