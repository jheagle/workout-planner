/** The main screens, left to right. */
export const MAIN_SCREENS = ['plan', 'today', 'progress'] as const
export type MainScreen = typeof MAIN_SCREENS[number]
/** The main screens, and the ones that open over them. Each has its name in the catalog: screens.plan. */
export const SCREENS = [...MAIN_SCREENS, 'settings', 'privacy'] as const
export type Screen = typeof SCREENS[number]

/** The app opens here, with a screen on each side. */
export const HOME_SCREEN: MainScreen = 'today'
