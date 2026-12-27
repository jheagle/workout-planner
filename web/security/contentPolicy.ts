import type { Plugin } from 'vite'

/**
 * What the built page may load and talk to: its own files, and nothing else. So a script that got into the page some
 * other way can't run, and data on the device can't be sent to another site.
 *
 * GitHub Pages can't send headers, so it goes in the page. A page can't set frame-ancestors for itself: another site
 * can still show the app in a frame (WP-37).
 */
export const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'self'"
].join('; ')

/** A Vite plugin that puts the policy in the built page. Not on the dev server, which adds scripts of its own. */
export const contentPolicy = (): Plugin => ({
  name: 'content-policy',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: html => ({
      // The charset stays the first thing in the head, where what reads a shared link expects it (WP-120)
      html: html.replace(/<meta charset=[^>]*>\s*/i, ''),
      tags: [
        { tag: 'meta', attrs: { charset: 'utf-8' }, injectTo: 'head-prepend' },
        // Before every script and style: a policy covers only what comes after it
        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' },
        { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head-prepend' }
      ]
    })
  }
})
