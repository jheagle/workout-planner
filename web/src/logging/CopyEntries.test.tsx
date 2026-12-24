import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { textToEntries } from '../../../core/src/logging/textToEntries'
import { listAllEntries } from '../data/entries/listAllEntries'
import { saveEntry } from '../data/entries/saveEntry'
import { saveExercise } from '../data/exercises/saveExercise'
import { testEntry } from '../test/testEntry'
import CopyEntries from './CopyEntries'

beforeEach(() => { vi.stubGlobal('indexedDB', new IDBFactory()) })
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const removeButton = () => screen.queryByRole('button', { name: /^Remove/ })

/** Render it and press the copy button. user-event gives the page a clipboard. */
const copyAll = async () => {
  const user = userEvent.setup()
  const { container } = render(<CopyEntries onRemoved={vi.fn()} />)
  await user.click(screen.getByRole('button', { name: 'Copy all entries' }))
  return { user, container }
}

test('copies the entries as text and keeps them on the phone', async () => {
  const saved = [await saveEntry(testEntry()), await saveEntry(testEntry({ date: '2026-12-20' }))]
  const { container } = await copyAll()
  expect(await screen.findByText('Copied 2 entries.')).toBeInTheDocument()
  expect(textToEntries(await navigator.clipboard.readText()).entries).toEqual(saved)
  expect(await listAllEntries()).toEqual(saved)
  expect(await axe(container)).toHaveNoViolations()
})

test('an exercise added on the phone is copied with its entries', async () => {
  const { _id, name } = await saveExercise('Cable row')
  await saveEntry(testEntry({ exercise_id: _id }))
  await copyAll()
  expect(await screen.findByText('Copied 1 entry.')).toBeInTheDocument()
  expect(textToEntries(await navigator.clipboard.readText()).exercises).toEqual([{ _id, name }])
})

test('with nothing logged, there is nothing to copy or remove', async () => {
  await copyAll()
  expect(await screen.findByText('Nothing to copy yet.')).toBeInTheDocument()
  expect(removeButton()).not.toBeInTheDocument()
})

test('shows the text when the browser refuses to copy', async () => {
  const saved = await saveEntry(testEntry())
  const user = userEvent.setup()
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('Not allowed'))
  const { container } = render(<CopyEntries onRemoved={vi.fn()} />)
  await user.click(screen.getByRole('button', { name: 'Copy all entries' }))
  const text = await screen.findByRole('textbox', { name: 'Copied entries' })
  expect(textToEntries((text as HTMLTextAreaElement).value).entries).toEqual([saved])
  expect(await axe(container)).toHaveNoViolations()
})

test('removes the copied entries only after a yes', async () => {
  await saveEntry(testEntry())
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  const { user } = await copyAll()
  await user.click(await screen.findByRole('button', { name: /^Remove/ }))
  expect(confirm).toHaveBeenCalledOnce()
  expect(await listAllEntries()).toHaveLength(1)
  await user.click(screen.getByRole('button', { name: /^Remove/ }))
  expect(await screen.findByText('Removed 1 entry.')).toBeInTheDocument()
  expect(await listAllEntries()).toEqual([])
  expect(removeButton()).not.toBeInTheDocument()
})
