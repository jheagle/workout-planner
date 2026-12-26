import { createServer } from 'http'
import {
  getMusclePriority,
  getExercisesForMuscle,
  getLastSession,
  getPlannedDays,
  logWorkout,
  updateWorkout,
  addExercise
} from '../assets/js/data/workoutQueries.js'
import { packDatabase } from '../assets/js/data/index.js'
import { localDate } from '#core/dates/localDate.ts'
import { isLocalRequest } from './isLocalRequest.js'

/**
 * The query string of GET /api/planned-days, checked: `from` is a 'YYYY-MM-DD' day (today when left out), `days` a
 * whole number from 1 to 28 (2 when left out). Throws on anything else, which the server answers with a 400.
 * @param {URLSearchParams} searchParams
 * @returns {{from: string, days: number}}
 */
export const plannedDaysParams = (searchParams) => {
  const from = searchParams.get('from') || localDate()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) throw new Error('from must be a date as YYYY-MM-DD')
  const days = searchParams.has('days') ? Number(searchParams.get('days')) : 2
  if (!Number.isInteger(days) || days < 1 || days > 28) throw new Error('days must be a whole number from 1 to 28')
  return { from, days }
}

const readJsonBody = (request) => new Promise((resolve, reject) => {
  let body = ''
  request.on('data', chunk => { body += chunk })
  request.on('end', () => {
    if (!body) {
      resolve({})
      return
    }
    try {
      resolve(JSON.parse(body))
    } catch (error) {
      reject(error)
    }
  })
  request.on('error', reject)
})

const sendJson = (response, statusCode, data) => {
  response.writeHead(statusCode, { 'Content-Type': 'application/json' })
  response.end(JSON.stringify(data))
}

const sendNoContent = (response) => {
  response.writeHead(204)
  response.end()
}

// Each route's handler receives (request, pathParams, searchParams). Routes are matched in
// order, GET before PATCH before POST within the same path isn't a concern since every pattern
// here is unique - keep that true if new routes are added.
const routes = [
  {
    method: 'GET',
    pattern: /^\/api\/muscle-priority$/,
    handler: async () => await getMusclePriority()
  },
  {
    method: 'GET',
    pattern: /^\/api\/exercises-for-muscle$/,
    handler: async (_request, _params, searchParams) => await getExercisesForMuscle(searchParams.get('muscleId'))
  },
  {
    method: 'GET',
    pattern: /^\/api\/last-session$/,
    handler: async (_request, _params, searchParams) => await getLastSession(searchParams.get('exerciseId'))
  },
  {
    method: 'GET',
    pattern: /^\/api\/planned-days$/,
    handler: async (_request, _params, searchParams) => {
      const { from, days } = plannedDaysParams(searchParams)
      return await getPlannedDays(from, days)
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/workouts$/,
    handler: async (request) => await logWorkout(await readJsonBody(request))
  },
  {
    method: 'PATCH',
    pattern: /^\/api\/workouts\/([^/]+)$/,
    handler: async (request, params) => await updateWorkout(params[0], await readJsonBody(request))
  },
  {
    method: 'POST',
    pattern: /^\/api\/exercises$/,
    handler: async (request) => {
      const { name, description, muscleAssignments } = await readJsonBody(request)
      return await addExercise({ name, description }, muscleAssignments)
    }
  }
]

/**
 * The workout-planner API: a thin HTTP layer over workoutQueries.js, so a static page served
 * elsewhere (nginx locally, or just the json files on a public static host for read-only viewing)
 * can reach the Node-side query/write logic this needs - a browser has no filesystem access, so
 * that logic can't run as page JS.
 */
export const createApp = () => createServer(async (request, response) => {
  if (!isLocalRequest(request.headers)) {
    sendJson(response, 403, { error: 'Only pages on this computer can use this' })
    return
  }
  if (request.headers.origin) {
    response.setHeader('Access-Control-Allow-Origin', request.headers.origin)
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS')
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    response.setHeader('Vary', 'Origin')
  }
  if (request.method === 'OPTIONS') {
    sendNoContent(response)
    return
  }
  const url = new URL(request.url, 'http://localhost')
  const route = routes.find(route => route.method === request.method && route.pattern.test(url.pathname))
  if (!route) {
    sendJson(response, 404, { error: 'Not found' })
    return
  }
  try {
    const match = url.pathname.match(route.pattern)
    const result = await route.handler(request, match.slice(1), url.searchParams)
    if (route.method !== 'GET') {
      // A write removes its record's packed file (json-fs-query never lets a page read a stale one), which sends the
      // page's next read back to one request per row: pack again before answering, so that read is fast too
      await packDatabase()
    }
    sendJson(response, 200, result)
  } catch (error) {
    sendJson(response, 400, { error: error.message })
  }
})

if (process.argv[1] && process.argv[1].endsWith('server.js')) {
  const port = process.env.PORT || 3001
  // Packed files are git-ignored, so a fresh checkout (or a hand edit) is packed once at start
  packDatabase().then(({ records, rows }) => {
    console.log(`database/ packed: ${records} records, ${rows} rows`)
    // Only this computer: it has no sign-in
    createApp().listen(port, 'localhost', () => console.log(`workout-planner API listening on port ${port}`))
  })
}
