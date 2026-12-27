import { useSyncExternalStore } from 'react'
import { serverAddress } from '../data/account/serverAddress'

let token: string | undefined
const watchers = new Set<() => void>()

/** The token of a sign-in link in the address. It's taken out at once, so it isn't kept in the history or shared. */
const takeToken = (): string | undefined => {
  const found = /^#sign-in=([\w-]+)$/.exec(window.location.hash)?.[1]
  if (found && serverAddress()) {
    token = found
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#settings`)
  }
  return token
}

const watch = (onChange: () => void): (() => void) => {
  watchers.add(onChange)
  window.addEventListener('hashchange', onChange)
  return () => {
    watchers.delete(onChange)
    window.removeEventListener('hashchange', onChange)
  }
}

/** The link was used, or isn't wanted. */
export const forgetSignInLink = (): void => {
  token = undefined
  watchers.forEach(changed => { changed() })
}

/** The token of the sign-in link the app was opened with, if any. Call it before useScreen, which reads the address too. */
export const useSignInLink = (): string | undefined => useSyncExternalStore(watch, takeToken)
