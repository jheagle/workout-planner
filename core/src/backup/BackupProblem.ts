/** What can be wrong with a backup file. */
export type BackupProblemCode = 'empty' | 'spreadsheet' | 'incomplete' | 'notBackup' | 'newer' | 'notList' | 'record'

/** Why a backup file can't be read, as a code: the app puts it in words. */
export class BackupProblem extends Error {
  readonly problem: BackupProblemCode
  /** Where it is: the table, and which record in it, from 1. */
  readonly place: { table?: string, record?: number }

  constructor (problem: BackupProblemCode, place: { table?: string, record?: number } = {}) {
    super(`Backup: ${problem} ${JSON.stringify(place)}`)
    this.name = 'BackupProblem'
    this.problem = problem
    this.place = place
  }
}
