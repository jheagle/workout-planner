import { afterEach, expect, test } from 'vitest'
import { typeInto } from './typeInto'

const real = Object.getOwnPropertyDescriptor(document, 'execCommand')
afterEach(() => {
  document.body.innerHTML = ''
  if (real) Object.defineProperty(document, 'execCommand', real)
  else Reflect.deleteProperty(document, 'execCommand')
})
const page = () => {
  document.body.innerHTML = '<input value="old"><button>Suggest</button>'
  const [field, button] = [document.querySelector('input'), document.querySelector('button')]
  if (!field || !button) throw new Error('No page')
  button.focus()
  return { field, button }
}

test('it replaces what is in the field, and the focus goes back', () => {
  const { field, button } = page()
  Object.defineProperty(document, 'execCommand', { configurable: true, value: (command: string, _: boolean, text: string) => {
    expect([command, document.activeElement, field.selectionStart, field.selectionEnd]).toEqual(['insertText', field, 0, 3])
    field.value = text
  } })
  expect(typeInto(field, 'six new words')).toBe(true)
  expect(document.activeElement).toBe(button)
})

test('it says so when the browser cannot', () => {
  const { field, button } = page()
  expect(typeInto(field, 'six new words')).toBe(false)
  expect(document.activeElement).toBe(button)
})
