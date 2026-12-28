const WIFI_KEY = 'workoutPlanner.syncWifiOnly'

/** What some browsers tell about the connection (Chrome on Android does, iPhones don't). */
type Connection = EventTarget & { type?: string }

/** The connection, when the browser says what kind it is. Without that, there's no Wi-Fi only setting. */
export const readConnection = (): Connection | undefined => {
  const { connection } = navigator as Navigator & { connection?: Connection }
  return connection?.type === undefined ? undefined : connection
}

/** Whether to sync by itself only without mobile data. Off until someone asks for it. */
export const readWifiOnly = (): boolean => {
  try {
    return window.localStorage.getItem(WIFI_KEY) === 'on'
  } catch {
    return false
  }
}
export const saveWifiOnly = (isOn: boolean): void => {
  try {
    window.localStorage.setItem(WIFI_KEY, isOn ? 'on' : 'off')
  } catch {
    // Storage is turned off
  }
}

/** Whether syncing has to wait for Wi-Fi now. */
export const isWaitingForWifi = (): boolean => readWifiOnly() && readConnection()?.type === 'cellular'
