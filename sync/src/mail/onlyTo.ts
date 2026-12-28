import type { SendMail } from '../signIn/types.ts'

/**
 * Only send emails to these addresses, and drop the others without a word: the answer to who asked stays the same, so it
 * doesn't tell who is on the list. Without the email, nobody gets in.
 * @param addresses - In lowercase, as readEmail gives them.
 * @param sendMail - Delivers the rest.
 */
export const onlyTo = (addresses: ReadonlySet<string>, sendMail: SendMail): SendMail =>
  async mail => { if (addresses.has(mail.to)) await sendMail(mail) }
