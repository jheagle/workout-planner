/** What a model wrote, from its JSON. Null when it isn't JSON. */
export const parsePlan = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}
