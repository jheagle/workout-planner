import { expect, test, vi } from 'vitest'
import { registerServiceWorker } from './registerServiceWorker'

test("registers the service worker from the app's own folder", async () => {
  const registration = {} as ServiceWorkerRegistration
  const register = vi.fn<ServiceWorkerContainer['register']>().mockResolvedValue(registration)
  expect(await registerServiceWorker('/workout-planner/', { register })).toBe(registration)
  expect(register).toHaveBeenCalledWith('/workout-planner/sw.js')
})

test("the app still starts when it can't be registered, or the browser has none", async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  await registerServiceWorker('/', { register: () => Promise.reject(new Error('No sw.js')) })
  await registerServiceWorker('/') // jsdom has no service workers
  expect(warn).toHaveBeenCalledTimes(2)
})
