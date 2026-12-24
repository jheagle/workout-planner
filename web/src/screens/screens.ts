/** The main screens, left to right. */
export const MAIN_SCREENS = ['plan', 'today', 'progress'] as const
export type MainScreen = typeof MAIN_SCREENS[number]
/** The main screens, and the ones that open over them. */
export type Screen = MainScreen | 'settings' | 'privacy'

/** The app opens here, with a screen on each side. */
export const HOME_SCREEN: MainScreen = 'today'

export const SCREEN_NAMES: Record<Screen, string> = { plan: 'Plan', today: 'Today', progress: 'Progress', settings: 'Settings', privacy: 'Privacy and security' }
