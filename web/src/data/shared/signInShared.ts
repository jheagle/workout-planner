import { startSharing } from './startSharing'
import { stopSharing } from './stopSharing'
import { isSharedComputer } from './tabKey'

/**
 * Sign in on a computer that others use. It's set up before that, so nothing of the account is ever stored in the usual way.
 * @returns What signing in did, or null when there are workouts here already: then nobody is signed in.
 */
export const signInShared = async <T>(signIn: () => Promise<T>): Promise<T | null> => {
  const wasShared = isSharedComputer()
  if (!await startSharing()) return null
  try {
    return await signIn()
  } catch (error) {
    if (!wasShared) await stopSharing()
    throw error
  }
}
