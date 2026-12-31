/** Text for the model. The marked part is kept in the prompt cache, so the second try reads it from there. */
export type PromptText = { type: 'text', text: string, cache_control?: { type: 'ephemeral' } }

/** A part of a reply: its text, or its thinking. */
export type ReplyBlock = { type: string, text?: string }

/** A turn of the conversation, as the Messages API takes it. */
export type ModelMessage =
  | { role: 'user', content: string | PromptText[] }
  /** The reply, sent back exactly as it came, thinking included. */
  | { role: 'assistant', content: ReplyBlock[] }

export type PlanPrompt = { system: string, messages: ModelMessage[] }

/** The tokens a request cost, by kind (input_tokens, output_tokens and those of the cache). The API can add kinds. */
export type ModelUsage = object

/** A finished message from the Messages API: the parts a plan needs. */
export type ModelResponse = {
  model: string,
  content: ReplyBlock[],
  usage: ModelUsage,
  stop_reason: string | null,
  stop_details?: { explanation?: string | null } | null
}

export type PlanReply = {
  /** What it wrote, as JSON. It can be anything (isPlan says whether it's a plan), and it's null when it isn't JSON. */
  plan: unknown,
  /** Exactly as it came, to send back with what's wrong. */
  content: ReplyBlock[],
  usage: ModelUsage,
  /** The one that answered. It can be another one than was asked. */
  model: string
}
