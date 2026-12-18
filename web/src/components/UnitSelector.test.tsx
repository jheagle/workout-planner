import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import UnitSelector from './UnitSelector'
import { readPreferredUnit } from '../data/units/readPreferredUnit'

afterEach(() => {
  localStorage.clear()
  cleanup()
})

describe('UnitSelector', () => {
  test('renders a fieldset with legend and radio buttons', () => {
    render(<UnitSelector />)
    expect(screen.getByRole('group')).toHaveTextContent('Show weights in')
    expect(screen.getByRole('radio', { name: /kg/ })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /lbs/ })).toBeInTheDocument()
    const radioUnits = screen.getAllByRole('radio')
    expect(radioUnits).toHaveLength(2)
    expect(radioUnits[0]).toHaveAttribute('value', 'kg')
    expect(radioUnits[1]).toHaveAttribute('value', 'lbs')
  })

  test('shows selected kg or lb', async () => {
    vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('en-CA')
    const user = userEvent.setup()
    render(<UnitSelector />)
    const kgRadio = screen.getByRole('radio', { name: /kg/ })
    const lbsRadio = screen.getByRole('radio', { name: /lbs/ })
    expect(kgRadio).toBeChecked()
    expect(lbsRadio).not.toBeChecked()
    await user.click(lbsRadio)
    expect(kgRadio).not.toBeChecked()
    expect(lbsRadio).toBeChecked()
    expect(readPreferredUnit()).toBe('lbs')
  })
})