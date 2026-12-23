import { useSyncExternalStore } from 'react'

// Mot de passe de l'app, demandé une fois puis gardé sur l'appareil.
// src/lib/api.js l'envoie à chaque requête.
const STORAGE_KEY = 'meal-organizer:password'

function readStored() {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function writeStored(value) {
  try {
    if (value == null) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // Stockage indisponible (navigation privée…) : à retaper à la prochaine visite
  }
}

let password = readStored()
// Vrai quand l'API a refusé la dernière requête faute de bon mot de passe
let locked = false
const listeners = new Set()

function setLocked(value) {
  locked = value
  listeners.forEach((listener) => listener())
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const getPassword = () => password

export function unlock(value) {
  password = value
  writeStored(value)
  setLocked(false)
}

// `refused` : mot de passe de la requête refusée. Une réponse tardive à un ancien
// mot de passe, ou à un essai de l'écran d'entrée, est ignorée.
export function lock(refused) {
  if (refused !== password) return
  password = null
  writeStored(null)
  setLocked(true)
}

export function useLocked() {
  return useSyncExternalStore(subscribe, () => locked)
}
