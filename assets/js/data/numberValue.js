/**
 * A number as a query value. Anything else is refused, since text here would become part of the query.
 * @param {(number|string|null|undefined)} value - a missing one stays missing, so a query that needs it still fails
 * @param {string} name - for the error
 * @returns {(number|null|undefined)}
 */
export const numberValue = (value, name) => {
  if (value === undefined || value === null) return value
  if (String(value).trim() === '' || !Number.isFinite(Number(value))) throw new Error(`${name} must be a number`)
  return Number(value)
}
