const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|[a-z0-9.-]+\.(localhost|local))$/i

const hostOf = address => {
  try {
    return new URL(address).hostname
  } catch {
    return ''
  }
}

/**
 * Whether a request is from this computer's own pages or tools. Any website can send requests to localhost, so one from
 * another site's page is refused, and so is one for another host name that was pointed here.
 * @param {{host?: string, origin?: string}} headers - a tool such as curl sends no origin
 * @returns {boolean}
 */
export const isLocalRequest = ({ host = '', origin }) =>
  LOCAL.test(hostOf(`http://${host}`)) && (origin === undefined || LOCAL.test(hostOf(origin)))
