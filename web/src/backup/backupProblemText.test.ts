import { expect, test } from 'vitest'
import { readBackup } from '../../../core/src/backup/readBackup'
import { backupProblemText } from './backupProblemText'

const problemOf = (text: string): string => {
  try {
    readBackup(text)
  } catch (error) {
    return backupProblemText(error)
  }
  return 'none'
}

test.each([
  ['', 'This file is empty.'],
  ['date,type,exercise,sets,reps,seconds,weight,unit,note,saved_at\r\n', 'This is the spreadsheet (.csv). Pick the backup, which ends in .json.'],
  ['{', "This isn't a backup, or part of it is missing."],
  ['[]', "This file isn't a backup from Relevo Fit."],
  ['{"workoutPlannerBackup":99,"tables":{}}', 'A newer version of the app made this backup. Update the app first.'],
  ['{"workoutPlannerBackup":1,"tables":{"plans":5}}', "This backup is damaged: plans isn't a list."],
  ['{"workoutPlannerBackup":1,"tables":{"plans":[{}]}}', "This backup is damaged: record 1 of plans can't be read."]
])('says what is wrong with %j', (text, words) => {
  expect(problemOf(text)).toBe(words)
})

test('keeps the words of an error from the browser', () => {
  expect(backupProblemText(new Error('Storage is full'))).toBe('Storage is full')
})
