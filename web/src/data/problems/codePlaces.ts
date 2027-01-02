const MOST = 8
/** A line of a stack: "at name (address:1:2)" in Chrome, "name@address:1:2" in Safari and Firefox. */
const FRAME = /^(?:\s*at\s|[^\s@]*@)(?:.*[/(\s])?([\w.-]+\.(?:js|ts|tsx))(?:\?[^:]*)?:(\d+):(\d+)\)?$/

/**
 * Where in the code an error came from: only file names, lines and columns. The stack's first lines can hold the
 * error's message, and that can quote the user's data.
 * @param stack - An error's stack, in any browser's format.
 */
export const codePlaces = (stack = ''): string[] => stack.split('\n').flatMap(line => {
  const [, file, row, column] = FRAME.exec(line) ?? []
  return file && row && column ? [`${file}:${row}:${column}`] : []
}).slice(0, MOST)
