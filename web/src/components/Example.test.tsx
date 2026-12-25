import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { axe } from 'vitest-axe'
import Example from './Example'

afterEach(cleanup)

test('is marked as an example, and nothing in it can be used', async () => {
  const { container } = render(<Example caption="After a workout."><button type="button">Remove</button></Example>)
  expect(screen.getByRole('figure')).toHaveTextContent('Example After a workout.Remove')
  expect(screen.getByText('Remove').closest('[inert]')).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
})
