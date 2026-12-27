import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import type { LoggingExercise } from '../../../core/src/logging/types'
import ExercisePicker from './ExercisePicker'

const [chest, back, bar] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()]
const bench: LoggingExercise = { _id: crypto.randomUUID(), name: 'Bench Press', muscles: [{ _id: chest, rank: 80 }], equipment: [bar] }
const pullUps: LoggingExercise = { _id: crypto.randomUUID(), name: 'Pull-ups', muscles: [{ _id: back, rank: 100 }], equipment: [bar] }
const pushUps: LoggingExercise = { _id: crypto.randomUUID(), name: 'Push-ups', muscles: [{ _id: chest, rank: 100 }], equipment: [] }
const filters = { muscles: [{ _id: back, name: 'Back', muscles: [back] }, { _id: chest, name: 'Chest', muscles: [chest] }], equipment: [{ _id: bar, name: 'Bar' }] }

afterEach(cleanup)

const show = (chosen?: LoggingExercise) => {
  const [onChoose, onAdd, onSubmit] = [vi.fn(), vi.fn(), vi.fn()]
  const { container } = render(<form onSubmit={onSubmit}>
    <ExercisePicker groups={[{ exercises: [bench] }, { label: 'Others', exercises: [pullUps, pushUps] }]} filters={filters} chosen={chosen} nameOf={({ name }) => name} onChoose={onChoose} onAdd={onAdd} />
    <button type="submit">After</button>
  </form>)
  return { container, onChoose, onAdd, onSubmit, field: screen.getByRole('combobox', { name: 'Exercise' }) }
}
const options = () => screen.queryAllByRole('listbox').flatMap(list => within(list).queryAllByRole('option')).map(({ textContent }) => textContent)

test('typing narrows the list, and a tap picks one', async () => {
  const { container, field, onChoose } = show()
  expect(options()).toEqual([])
  await userEvent.click(field)
  expect(options()).toEqual(['Bench Press', 'Pull-ups', 'Push-ups'])
  await userEvent.type(field, 'pushup')
  expect(options()).toEqual(['Push-ups'])
  expect(screen.getByText('1 found')).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
  await userEvent.click(screen.getByRole('option', { name: 'Push-ups' }))
  expect(onChoose).toHaveBeenCalledExactlyOnceWith(pushUps)
  expect(options()).toEqual([])
})

test('finds by more than the name', async () => {
  render(<ExercisePicker groups={[{ exercises: [{ ...bench, searchWords: 'chest barbell' }, pullUps] }]} filters={filters} chosen={undefined} nameOf={({ name }) => name} onChoose={vi.fn()} />)
  await userEvent.type(screen.getByRole('combobox', { name: 'Exercise' }), 'chest')
  expect(options()).toEqual(['Bench Press'])
})

test('works with the keyboard alone, and Enter never sends the form', async () => {
  const { field, onChoose, onSubmit } = show(pullUps)
  await userEvent.tab()
  expect(options()).toEqual([])
  await userEvent.keyboard('{Enter}')
  const isOn = (name: string) => { expect(field).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name }).id) }
  // Starts at the one that's picked, and goes round
  isOn('Pull-ups')
  await userEvent.keyboard('{ArrowDown}')
  isOn('Push-ups')
  await userEvent.keyboard('{ArrowDown}')
  isOn('Bench Press')
  await userEvent.keyboard('{ArrowUp}')
  isOn('Push-ups')
  await userEvent.keyboard('ben{Enter}')
  expect(onChoose).toHaveBeenCalledExactlyOnceWith(bench)
  expect(onSubmit).not.toHaveBeenCalled()
})

test('leaving without picking keeps the one that was picked', async () => {
  const { field, onChoose } = show(pullUps)
  await userEvent.type(field, 'ben{Escape}')
  expect(field).toHaveDisplayValue('Pull-ups')
  // Typing right away starts a new search, not one for the name with more after it
  await userEvent.keyboard('ben')
  expect(options()).toEqual(['Bench Press'])
  await userEvent.click(document.body)
  expect(options()).toEqual([])
  expect(field).toHaveDisplayValue('Pull-ups')
  expect(onChoose).not.toHaveBeenCalled()
})

test('when nothing fits, the button adds what was typed', async () => {
  const { container, field, onAdd, onChoose } = show()
  await userEvent.type(field, 'Swimming ')
  expect(options()).toEqual([])
  expect(screen.getByText('Nothing fits "Swimming".')).toBeInTheDocument()
  expect(screen.getByText("Don't see the exercise you need?")).toBeInTheDocument()
  await userEvent.keyboard('{ArrowDown}{Enter}')
  expect(onChoose).not.toHaveBeenCalled()
  expect(await axe(container)).toHaveNoViolations()
  await userEvent.click(screen.getByRole('button', { name: 'Add your own exercise' }))
  expect(onAdd).toHaveBeenCalledExactlyOnceWith('Swimming')
})

test('filters by muscle and equipment, together with the search, and stay on for the next one', async () => {
  const { container, field, onChoose } = show()
  expect(screen.queryByRole('combobox', { name: 'Muscle' })).not.toBeInTheDocument()
  await userEvent.click(field)
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Muscle' }), 'Chest')
  expect(options()).toEqual(['Bench Press', 'Push-ups'])
  expect(screen.getByText('2 found')).toBeInTheDocument()
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Equipment' }), 'No equipment')
  expect(options()).toEqual(['Push-ups'])
  expect(await axe(container)).toHaveNoViolations()
  await userEvent.type(field, 'pull')
  expect(screen.getByText('Nothing fits "pull" with these filters.')).toBeInTheDocument()
  await userEvent.clear(field)
  await userEvent.click(screen.getByRole('option', { name: 'Push-ups' }))
  expect(onChoose).toHaveBeenCalledExactlyOnceWith(pushUps)
  // Closed, a filter that is on still shows
  expect(options()).toEqual([])
  expect(screen.getByRole('combobox', { name: 'Equipment' })).toHaveDisplayValue('No equipment')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Equipment' }), 'Bar')
  expect(options()).toEqual(['Bench Press'])
})
