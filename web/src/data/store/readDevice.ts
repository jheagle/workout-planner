import { requestResult } from '../entries/requestResult'
import type { StoredDevice } from './types'

/** What this device needs to open its data, or undefined when it has none yet. */
export const readDevice = (transaction: IDBTransaction): Promise<StoredDevice | undefined> =>
  requestResult(transaction.objectStore('device').get('this') as IDBRequest<StoredDevice | undefined>)
