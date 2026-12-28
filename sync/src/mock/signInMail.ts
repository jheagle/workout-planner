// Shows how the sign-in email looks, on a page to open in a browser: npm run mail:mock
import { mkdir, writeFile } from 'node:fs/promises'
import { signInMail } from '../signIn/signInMail.ts'

const escape = (text: string): string => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
const { subject, text, html } = signInMail('ann@example.com', 'https://app.example', 'x'.repeat(43), 'KTRW4M7P')
const shown = (title: string, width: number): string =>
  `<section><h2>${title}</h2><iframe title="${title}" style="width: ${String(width)}px" srcdoc="${escape(html)}"></iframe></section>`

const folder = new URL('../../dist/', import.meta.url)
const page = new URL('sign-in-mail.html', folder)
await mkdir(folder, { recursive: true })
await writeFile(page, `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Mock: the sign-in email</title>
<style>
  body { margin: 24px; font-family: sans-serif; background: #eee; color: #222 }
  main { display: flex; flex-wrap: wrap; gap: 24px; align-items: start }
  h2 { font-size: 16px }
  iframe, pre { box-sizing: border-box; height: 460px; margin: 0; border: 1px solid #bbb; background: #fff }
  pre { width: 420px; padding: 16px; white-space: pre-wrap; overflow-wrap: anywhere }
</style>
<h1>${escape(subject)}</h1>
<p>A mock with a made-up code and link. Email programs differ, Outlook most: try it there with a real email.</p>
<main>
${shown('On a computer', 640)}
${shown('On a phone', 360)}
<section><h2>Text only</h2><pre>${escape(text)}</pre></section>
</main>
</html>
`)
console.log(`Open ${page.href}`)
