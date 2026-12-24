/**
 * Give the user a file to save.
 * @param name - The file's name.
 * @param type - Its media type.
 * @param text - What's in it.
 */
export const downloadText = (name: string, type: string, text: string): void => {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // The browser still reads it after the click
  setTimeout(() => { URL.revokeObjectURL(url) }, 60_000)
}
