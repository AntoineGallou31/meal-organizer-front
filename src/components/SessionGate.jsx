import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { setUser, useSession } from '../lib/session'
import LoginScreen from './LoginScreen'
import { Preloader } from './ui'

// Demande qui est là avant d'afficher l'app. La dernière personne connue est gardée sur
// l'appareil : l'app s'ouvre alors tout de suite et la vérification se fait derrière.
export default function SessionGate({ children }) {
  const { code, user, needsLogin } = useSession()
  const queryClient = useQueryClient()

  const meQuery = useQuery({
    queryKey: ['me', code],
    queryFn: () => api.getMe(),
    enabled: !needsLogin,
    retry: (count, error) => error?.status !== 401 && count < 1,
  })

  useEffect(() => {
    if (meQuery.data) setUser(meQuery.data)
  }, [meQuery.data])

  // Déconnexion : rien de la personne précédente ne reste en mémoire
  useEffect(() => {
    if (needsLogin) queryClient.clear()
  }, [needsLogin, queryClient])

  if (needsLogin) return <LoginScreen />
  // Serveur injoignable : les écrans affichent leurs propres erreurs
  if (user || (meQuery.isError && meQuery.error?.status !== 401)) return children

  return (
    <div role="status" className="flex min-h-[60vh] items-center justify-center">
      <Preloader />
      <span className="sr-only">Chargement…</span>
    </div>
  )
}
