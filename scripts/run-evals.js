/**
 * Runs the plan eval set (assets/js/plan/planEvals.js) on the real database and Joshua's gym profile, saves every
 * run, and prints the grades: pass or not, first-round passes, the rules broken, tokens, dollars and time.
 *
 * Each case that reaches the model is a real call: it needs ANTHROPIC_API_KEY and costs money (about $1 and a few
 * minutes at high effort). The free modes come first:
 *
 *   npm run evals -- --dry-run                 the cases' goals against today's numbers, no model call
 *   npm run evals -- --exercises               exercises with an estimated max, to pick new cases from
 *   npm run evals -- --regrade .evals/<run>/   grade a saved run again against the current rules, no model call
 *   npm run evals -- [--case id,id] [--effort high] [--model claude-opus-5-5] [--batch] [--out .evals/<run>/]
 *     [--fallback claude-opus-5-5 [--fallback-effort medium]]
 *
 * --fallback asks a second model when the first gives no passing plan, as npm run plan does (no fallback by default,
 * so a run measures one model). *
 * --batch sends each round through the Message Batches API: half the price, and the cases run side by side (each
 * waits on its own batch), but a batch can take from minutes to hours and has no refusal fallback.
 *
 * Runs are saved in .evals/ (git-ignored: they hold Joshua's real plans): one JSON file per case, written as each
 * finishes, and grades.txt. The key is read like npm run plan's: ~/.config/anthropic/env, or the environment.
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { configure, query } from 'json-fs-query'
import { buildPlanContext } from '#core/planner/buildPlanContext.ts'
import { readPlanRows } from '../assets/js/plan/readPlanRows.js'
import { joshuaProfile } from '../assets/js/plan/gymProfile.js'
import { batchPlanModel, claudePlanModel } from '../assets/js/plan/planModel.js'
import { EVAL_CASES, formatGrades, gradeRecord, previewCase, runEvalCase } from '../assets/js/plan/planEvals.js'

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`)
  return index === -1 ? fallback : args[index + 1]
}
const flag = name => args.includes(`--${name}`)

configure({ databasePath: option('database', 'database/') })

const profile = joshuaProfile

const pickCases = () => {
  const wanted = option('case')
  if (!wanted) return EVAL_CASES
  const ids = wanted.split(',')
  const unknown = ids.filter(id => !EVAL_CASES.some(evalCase => evalCase.id === id))
  if (unknown.length) throw new Error(`No eval case ${unknown.join(', ')}; the cases: ${EVAL_CASES.map(evalCase => evalCase.id).join(', ')}`)
  return EVAL_CASES.filter(evalCase => ids.includes(evalCase.id))
}

const dryRun = rows => {
  pickCases().forEach(evalCase => {
    const preview = previewCase(evalCase, { rows, profile })
    console.log(`${preview.fits ? 'fits' : 'DOES NOT FIT'}  ${preview.case} (expect ${preview.expect}): max now ${preview.estimatedMax ?? '?'}, ` +
      `goal needs ${preview.targetMax}, the weeks reach ${preview.reachable ?? '?'} ${profile.unit}`)
    preview.goalErrors.forEach(({ path, message }) => console.log(`    - ${path}: ${message}`))
  })
}

const listExercises = rows => {
  // Any goal works for the context; only the exercises are printed
  const goal = { exerciseId: String(rows.exercises[0]._id), weight: { amount: 1, unit: profile.unit }, reps: 1, weeks: 4 }
  const { exercises } = buildPlanContext({ goal, profile, rows, today: new Date() })
  exercises
    .filter(exercise => exercise.estimatedMax)
    .sort((first, second) => second.estimatedMax.amount - first.estimatedMax.amount)
    .forEach(exercise => {
      const last = exercise.last
      const lastText = last ? `last ${last.date}: ${last.sets ?? '?'} x ${last.reps ?? '?'}${last.weight ? ` @ ${last.weight.amount} ${last.weight.unit}` : ''}` : ''
      console.log(`${String(exercise.estimatedMax.amount).padStart(6)}  ${exercise.name}  (${lastText})`)
    })
}

const regrade = async (rows, directory) => {
  const files = (await readdir(directory)).filter(file => file.endsWith('.json')).sort()
  if (!files.length) throw new Error(`No saved cases in ${directory}`)
  const records = await Promise.all(files.map(async file => JSON.parse(await readFile(join(directory, file), 'utf8'))))
  console.log(`Re-graded against the current rules (run of ${records[0].today}, ${records[0].model}, effort ${records[0].effort ?? '?'}${records[0].batch ? ', batch' : ''}):\n`)
  console.log(formatGrades(records.map(record => gradeRecord(record, { rows, profile }))))
}

const run = async rows => {
  const cases = pickCases()
  const modelName = option('model', 'claude-opus-5-5')
  const effort = option('effort', 'high')
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-')
  const batch = flag('batch')
  const directory = option('out', join('.evals', `${stamp}-${modelName}-${effort}${option('fallback') ? `-then-${option('fallback')}` : ''}${batch ? '-batch' : ''}`))
  await mkdir(directory, { recursive: true })
  const makeModel = (name, level) => batch ? batchPlanModel({ model: name, effort: level }) : claudePlanModel({ model: name, effort: level })
  const model = makeModel(modelName, effort)
  const fallback = option('fallback') ? makeModel(option('fallback'), option('fallback-effort', 'medium')) : null
  const runOne = async evalCase => {
    console.log(`${evalCase.id}: running...`)
    const record = await runEvalCase(evalCase, { rows, profile, model, fallback, effort })
    await writeFile(join(directory, `${evalCase.id}.json`), `${JSON.stringify(record, null, 2)}\n`)
    console.log(`${evalCase.id}: ${record.status}${record.reason ? ` (${record.reason})` : ''}${record.fellBack ? ', after the fallback' : ''}, ` +
      `${record.rounds.length} round(s), ${record.seconds}s`)
    return gradeRecord(record, { rows, profile })
  }
  // Batches wait on the API, so the cases go side by side; streamed calls go one at a time
  const grades = []
  if (batch) grades.push(...await Promise.all(cases.map(runOne)))
  else for (const evalCase of cases) grades.push(await runOne(evalCase))
  const text = formatGrades(grades)
  await writeFile(join(directory, 'grades.txt'), `${text}\n`)
  console.log(`\n${text}\n\nSaved in ${directory}`)
  if (grades.some(graded => !graded.pass)) process.exitCode = 1
}

const main = async () => {
  const rows = await readPlanRows(query)
  if (flag('dry-run')) return dryRun(rows)
  if (flag('exercises')) return listExercises(rows)
  if (flag('regrade')) {
    const directory = option('regrade')
    // --regrade with no folder used to fall through to a real (paid) run: refuse instead
    if (!directory || directory.startsWith('--')) throw new Error('--regrade needs the saved run\'s folder: npm run evals -- --regrade .evals/<run>/')
    return regrade(rows, directory)
  }
  return run(rows)
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
