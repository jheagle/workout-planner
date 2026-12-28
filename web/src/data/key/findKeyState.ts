import { readDevice } from '../store/readDevice'
import { withStore } from '../store/withStore'
import type { KeyServer, KeyState } from './types'

/** What this device has to do before its data can go to the account it's signed in to. */
export const findKeyState = async (server: KeyServer): Promise<KeyState> => {
  const [{ account, lock }, device] = await Promise.all([server.find(), withStore('readonly', readDevice)])
  if (device?.account && device.account !== account) return 'other'
  if (!lock) return 'new'
  return device?.account ? 'ready' : 'locked'
}
