import { limits } from './limits.ts'

const FONT = 'font-family: Arial, Helvetica, sans-serif;'
const line = (content: string, style = ''): string => `<p style="margin: 0 0 20px; ${style}">${content}</p>`

/**
 * The sign-in email as a page, with the same words as its text (signInMail). Kept to what Outlook shows well: one table,
 * styles on the elements, no pictures and nothing loaded from elsewhere.
 * @param link - The sign-in link, from a URL's href, so it holds no quotes or tags.
 * @param code - The code, as people read it.
 */
export const signInHtml = (link: string, code: string): string => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign in to Relevo Fit</title>
</head>
<body style="margin: 0; padding: 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td style="padding: 24px 16px; ${FONT} font-size: 16px; line-height: 24px;">
${line('To sign in to Relevo Fit, type this code where you asked for it:')}
${line(code, "font-family: Consolas, 'Courier New', monospace; font-size: 28px; line-height: 36px; font-weight: bold;")}
${line(`Or <a href="${link}">open this link</a>, if you use it in a browser.`)}
${line(`They work once, for ${String(limits.minutes)} minutes.`)}
${line("Didn't ask for this? Then you can ignore it, and don't share the code or the link with anyone: they let someone in.", 'font-size: 14px; line-height: 21px;')}
</td></tr>
</table>
</body>
</html>
`
