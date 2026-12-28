import type { UUID } from '../../../core/src/records/types.ts'

/** Who a link or a code turned out to be from. */
export type SignedIn = { account: UUID, email: string }

/** An email to send, as plain text and as a page. */
export type Mail = { to: string, subject: string, text: string, html: string }

/** Hands an email to whatever delivers it. An error's code gets reported, so never put an address in it. */
export type SendMail = (mail: Mail) => Promise<void>
