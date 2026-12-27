const SOUND_KEY = 'workoutPlanner.restSound'
const SCREEN_KEY = 'workoutPlanner.restScreen'

const read = (key: string, usual: boolean): boolean => {
  try {
    const stored = window.localStorage.getItem(key)
    return stored === null ? usual : stored === 'on'
  } catch {
    return usual
  }
}
const save = (key: string, isOn: boolean): void => {
  try {
    window.localStorage.setItem(key, isOn ? 'on' : 'off')
  } catch {
    // Storage is turned off
  }
}

/** Whether to make a sound and vibrate when the rest is over. Off until someone asks for it. */
export const readRestSound = (): boolean => read(SOUND_KEY, false)
export const saveRestSound = (isOn: boolean): void => { save(SOUND_KEY, isOn) }

/** Whether to keep the screen on during a rest. */
export const readRestScreen = (): boolean => read(SCREEN_KEY, true)
export const saveRestScreen = (isOn: boolean): void => { save(SCREEN_KEY, isOn) }
