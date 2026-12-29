import { requestResult } from '../entries/requestResult'
import { readDevice } from '../store/readDevice'

/** Whether there's anything of someone's on this device: workouts, or an account's key. */
export const hasOwnData = async (transaction: IDBTransaction): Promise<boolean> => {
  const [device, changes, snapshots] = await Promise.all([
    readDevice(transaction),
    requestResult(transaction.objectStore('changes').count()),
    requestResult(transaction.objectStore('snapshot').count())
  ])
  return Boolean(device?.account) || changes + snapshots > 0
}
