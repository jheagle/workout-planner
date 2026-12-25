import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { applyUpdate } from './applyUpdate'
import UpdateNotice from './UpdateNotice'

vi.mock('./applyUpdate', () => ({ applyUpdate: vi.fn() }))

afterEach(() => { cleanup() })

const registered = (waiting: EventTarget | null): Promise<ServiceWorkerRegistration> =>
  Promise.resolve(Object.assign(new EventTarget(), { active: new EventTarget(), installing: null, waiting }) as unknown as ServiceWorkerRegistration)

test('offers a waiting version, and uses it only when asked', async () => {
  const waiting = new EventTarget()
  const { container } = render(<UpdateNotice registration={registered(waiting)} />)
  const button = await screen.findByRole('button', { name: 'Update' })
  expect(screen.getByRole('status')).toHaveTextContent('A new version is ready.')
  expect(applyUpdate).not.toHaveBeenCalled()
  expect(await axe(container)).toHaveNoViolations()
  await userEvent.click(button)
  expect(applyUpdate).toHaveBeenCalledExactlyOnceWith(waiting)
})

test('goes away for later, and the new version stays unused', async () => {
  vi.mocked(applyUpdate).mockClear()
  render(<UpdateNotice registration={registered(new EventTarget())} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Later' }))
  expect(screen.getByRole('status')).toBeEmptyDOMElement()
  expect(applyUpdate).not.toHaveBeenCalled()
})

test('says nothing when there is no new version, or no service worker', async () => {
  const none = registered(null)
  const failed = Promise.resolve(undefined)
  render(<><UpdateNotice registration={none} /><UpdateNotice registration={failed} /></>)
  await Promise.all([none, failed])
  screen.getAllByRole('status').forEach(status => { expect(status).toBeEmptyDOMElement() })
})
