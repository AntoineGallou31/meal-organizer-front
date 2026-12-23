import { useSyncExternalStore } from 'react'

// Personne connectée. L'accès se fait par un code personnel, contenu dans un lien
// (…/#code=xxxx) et gardé sur l’appareil. src/lib/api.js l’envoie à chaque requête.
const CODE_KEY = 'meal-organizer:code'
const USER_KEY = 'meal-organizer:user'

function read(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key, value) {
  try {
    if (value == null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Stockage indisponible (navigation privée…) : la connexion ne dure que le temps de la visite
  }
}

function readUser() {
  try {
    return JSON.parse(read(USER_KEY))
  } catch {
    return null
  }
}

// Code contenu dans un lien personnel ou tapé tel quel
export function extractCode(text) {
  const value = String(text ?? '').trim()
  const fromLink = value.match(/#code=([^&\s]+)/)
  return (fromLink ? fromLink[1] : value).toLowerCase().replace(/[^a-z0-9]/g, '')
}

export function getPersonalLink(code) {
  return `${window.location.origin}/#code=${code}`
}

// Le code du lien est retiré de l'adresse pour ne pas être partagé par erreur
function takeCodeFromLink() {
  if (!window.location.hash.startsWith('#code=')) return null
  const code = extractCode(window.location.hash)
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
  return code || null
}

const linkCode = takeCodeFromLink()
// Lien ouvert dans un onglet où l'app est déjà affichée : seule l'adresse change
window.addEventListener('hashchange', () => {
  if (window.location.hash.startsWith('#code=')) window.location.reload()
})
const storedCode = read(CODE_KEY)
if (!storedCode && linkCode) write(CODE_KEY, linkCode)

// Un appareil déjà connecté le reste : le lien d'un invité ouvert par le propriétaire
// ne le déconnecte pas. Ce lien ne sert que si le code gardé n'est plus accepté.
let spareCode = storedCode && linkCode !== storedCode ? linkCode : null

// user : { authEnabled, name, isOwner }, ou null tant qu'il n'est pas connu
let state = { code: storedCode || linkCode, user: storedCode ? readUser() : null, needsLogin: false }
const listeners = new Set()

function setState(patch) {
  state = { ...state, ...patch }
  listeners.forEach((listener) => listener())
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const getCode = () => state.code

export function setUser(user) {
  write(USER_KEY, JSON.stringify(user))
  setState({ user, needsLogin: false })
}

export function signIn(code) {
  write(CODE_KEY, code)
  setState({ code, user: null, needsLogin: false })
}

export function signOut() {
  write(CODE_KEY, null)
  write(USER_KEY, null)
  setState({ code: null, user: null, needsLogin: true })
}

// L'API a refusé `code`. Une réponse tardive à un ancien code est ignorée.
export function rejectCode(code) {
  if (code !== state.code) return
  if (spareCode) {
    const next = spareCode
    spareCode = null
    signIn(next)
  } else {
    signOut()
  }
}

export function useSession() {
  return useSyncExternalStore(subscribe, () => state)
}

// Faux pour un invité : il consulte les recettes sans pouvoir les modifier.
// Vrai tant que la personne n'est pas connue ; l'API refuse de toute façon.
export function useCanEditRecipes() {
  return useSession().user?.isOwner ?? true
}
