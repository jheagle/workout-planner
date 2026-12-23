import { expect, test, vi } from 'vitest'
import { applyUpdate } from './applyUpdate'

test('asks for the waiting version, and reloads once it is in use', () => {
  const container = new EventTarget() as ServiceWorkerContainer
  const postMessage = vi.fn()
  const reload = vi.fn()
  applyUpdate({ postMessage }, container, reload)
  expect(postMessage).toHaveBeenCalledExactlyOnceWith('use this version')
  expect(reload).not.toHaveBeenCalled()
  container.dispatchEvent(new Event('controllerchange'))
  container.dispatchEvent(new Event('controllerchange'))
  expect(reload).toHaveBeenCalledTimes(1)
})
