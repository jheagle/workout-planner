/** An email to send, as plain text. */
export type Mail = { to: string, subject: string, text: string }

/** Hands an email to whatever delivers it. An error's code gets reported, so never put an address in it. */
export type SendMail = (mail: Mail) => Promise<void>
