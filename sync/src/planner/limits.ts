/** What a plan request may hold at most. The whole exercise list, in a gym with everything, is about 105 KB. */
export const limits = {
  /** One request's body, in bytes. */
  body: 256 * 1024,
  exercises: 500,
  /** Muscles in all, and equipment or muscles of one exercise. */
  muscles: 100,
  /** A name, a readable key or an id, in characters. */
  name: 80,
  /** Problems with a plan, and the characters of one. */
  errors: 200,
  message: 500
}
