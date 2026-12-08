/**
 * A small CSV reader for exports (Strava's activities.csv): quoted fields may hold commas, quotes ("") and newlines.
 * @module csv
 */

/**
 * Read CSV text into rows of fields.
 * @param {string} text
 * @returns {Array<string[]>}
 */
export const parseCsv = text => {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let index = 0; index < text.length; index++) {
    const char = text[index]
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"'
        index++
      } else if (char === '"') {
        quoted = false
      } else {
        field += char
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += char
    }
  }
  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

/**
 * Read CSV text with a header row into objects keyed by the header's names.
 * @param {string} text
 * @returns {Array<Object<string, string>>}
 */
export const parseCsvRecords = text => {
  const [header = [], ...rows] = parseCsv(text)
  return rows
    .filter(row => row.length > 1 || row[0])
    .map(row => Object.fromEntries(header.map((name, index) => [name, row[index] ?? ''])))
}
