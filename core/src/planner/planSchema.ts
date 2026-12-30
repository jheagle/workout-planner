const weight = {
  type: 'object',
  description: "The weight on the equipment, in the equipment's own unit. Null for exercises with no weight.",
  properties: {
    amount: { type: 'number' },
    unit: { type: 'string', enum: ['kg', 'lbs'] }
  },
  required: ['amount', 'unit'],
  additionalProperties: false
}

const exercise = {
  type: 'object',
  properties: {
    exerciseId: { type: 'string', description: 'An exercise id from the context.' },
    equipmentId: {
      anyOf: [{ type: 'string' }, { type: 'null' }],
      description: "The loaded equipment the weight is for, from that exercise's equipment; null when it has none."
    },
    sets: { type: 'integer' },
    reps: { type: 'integer' },
    weight: { anyOf: [weight, { type: 'null' }] }
  },
  required: ['exerciseId', 'equipmentId', 'sets', 'reps', 'weight'],
  additionalProperties: false
}

const day = {
  type: 'object',
  properties: {
    dayOfWeek: { type: 'integer', description: '1 is Monday, 7 is Sunday.' },
    exercises: { type: 'array', items: exercise }
  },
  required: ['dayOfWeek', 'exercises'],
  additionalProperties: false
}

const week = {
  type: 'object',
  properties: {
    week: { type: 'integer', description: 'Counts from 1.' },
    days: { type: 'array', items: day }
  },
  required: ['week', 'days'],
  additionalProperties: false
}

/**
 * The shape of a plan, as the JSON schema for a model's structured output. It holds only the shape: ranges and rules (sets,
 * reps, weights the equipment can make, weekly volume) are the checks' job, so their errors can name the exact field and the
 * model can fix it. ProposedPlan is the same shape as a type, and isPlan checks it.
 */
export const planSchema = {
  type: 'object',
  properties: {
    summary: { type: 'string', description: 'Two or three sentences: the approach and how the weights progress.' },
    weeks: { type: 'array', items: week }
  },
  required: ['summary', 'weeks'],
  additionalProperties: false
}
