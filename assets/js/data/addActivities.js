import { packDatabase, query, quote } from 'json-fs-query'
import { newActivities } from '#core/activities/newActivities.ts'
import { migrate } from './migrations.js'

/**
 * Store the activities that aren't stored yet, then repack the database (WP-81). Used by the import scripts.
 * @param {Array<Object>} activities - from an export's reader in core/src/activities
 * @param {Object} [options]
 * @param {boolean} [options.dryRun=false] - change nothing, only tell what would be added
 * @returns {Promise<string>} what was added, for people
 */
export const addActivities = async (activities, { dryRun = false } = {}) => {
  // A dry run changes nothing, so the record may not be there yet
  if (!dryRun) await migrate(query, quote)
  const [records] = await query('show records')
  const [stored] = records.includes('activities') ? await query('read activities') : [[]]
  const added = newActivities(activities, stored)
  if (added.length && !dryRun) {
    const values = added.map(row => `(${Object.entries(row).map(([field, value]) => `${field} = ${typeof value === 'number' ? value : quote(value)}`).join(', ')})`)
    await query(`insert activities values ${values.join(', ')}`)
    await packDatabase()
  }
  const summary = `${dryRun ? 'Would add' : 'Added'} ${added.length} of ${activities.length} activities`
  if (!added.length) return summary
  const counts = new Map()
  added.forEach(({ type }) => counts.set(type, (counts.get(type) || 0) + 1))
  return `${summary}, ${added[0].date} to ${added.at(-1).date}: ${[...counts].map(([type, count]) => `${type} ${count}`).join(', ')}`
}
