import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import clsx from 'clsx'
import { api } from '../lib/api'
import { extractCode, setUser, signIn } from '../lib/session'
import { FOCUS_RING } from './recipes/styles'

function getLoginError(error) {
  if (error?.status === 401) return "Ce code n'est pas reconnu. Vérifiez-le ou demandez un nouveau lien."
  if (error instanceof TypeError) return 'Pas de connexion au serveur'
  return error?.message
}

export default function LoginScreen() {
  const [value, setValue] = useState('')
  const code = extractCode(value)

  const mutation = useMutation({
    mutationFn: (submitted) => api.getMe(submitted),
    onSuccess: (user, submitted) => {
      signIn(submitted)
      setUser(user)
    },
  })

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-6 py-10">
      <img src="/icon-192.png" alt="" className="size-16 rounded-2xl" />
      <h1 className="mt-5 text-[26px]/[34px] font-semibold tracking-[-0.02em] text-sage-900">Meal Organizer</h1>
      <p className="mt-1.5 text-sm text-sage-700">Collez le lien ou le code que vous avez reçu.</p>

      <form
        className="mt-6 flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          if (code && !mutation.isPending) mutation.mutate(code)
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-sage-700">Lien ou code personnel</span>
          <input
            type="text"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="h-[50px] rounded-2xl border border-sage-200 bg-white px-4 text-base text-sage-900 outline-none focus-visible:border-sage-500 focus-visible:ring-2 focus-visible:ring-terracotta-700/30"
          />
        </label>
        {mutation.isError ? (
          <p role="alert" className="text-sm text-red-700">
            {getLoginError(mutation.error)}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={!code || mutation.isPending}
          className={clsx(
            'h-[50px] rounded-2xl bg-terracotta-700 text-[15px] font-semibold text-white transition hover:bg-terracotta-800 focus-visible:ring-offset-2 disabled:opacity-50',
            FOCUS_RING,
          )}
        >
          {mutation.isPending ? 'Connexion…' : 'Entrer'}
        </button>
      </form>
    </main>
  )
}
