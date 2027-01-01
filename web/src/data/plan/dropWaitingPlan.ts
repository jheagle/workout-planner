import { serverAddress } from '../account/serverAddress'
import { planServer } from './planServer'
import { readWaitingPlan, saveWaitingPlan } from './waitingPlan'

/** Nobody waits for the plan that's being made any more. When the server doesn't hear it, it forgets the plan within the hour. */
export const dropWaitingPlan = async (): Promise<void> => {
  const waiting = readWaitingPlan()
  saveWaitingPlan(undefined)
  const address = serverAddress()
  if (waiting && address) await planServer(address).forget(waiting.id).catch(() => undefined)
}
