import { afterEach, expect, test, vi } from 'vitest'
import { watchForUpdate } from './watchForUpdate'

/** A registration as the browser has it, with the parts that change left open. */
class FakeRegistration extends EventTarget {
  active: ServiceWorker | null = null
  waiting: ServiceWorker | null = null
  installing: EventTarget | null = null
  update = vi.fn(() => Promise.resolve())
}
const asRegistration = (fake: FakeRegistration): ServiceWorkerRegistration => fake as unknown as ServiceWorkerRegistration
const worker = (): ServiceWorker => new EventTarget() as ServiceWorker

let stop = (): void => undefined
afterEach(() => { stop() })

test('tells of a version that was already waiting', () => {
  const fake = Object.assign(new FakeRegistration(), { active: worker(), waiting: worker() })
  const onReady = vi.fn()
  stop = watchForUpdate(asRegistration(fake), onReady)
  expect(onReady).toHaveBeenCalledExactlyOnceWith(fake.waiting)
})

test('tells of a new version once it has been downloaded, but not of the first one', () => {
  const fake = new FakeRegistration()
  const onReady = vi.fn()
  stop = watchForUpdate(asRegistration(fake), onReady)
  const install = (): void => {
    const next = worker()
    fake.installing = next
    fake.dispatchEvent(new Event('updatefound'))
    fake.installing = null
    fake.waiting = next
    next.dispatchEvent(new Event('statechange'))
  }
  install()
  expect(onReady).not.toHaveBeenCalled()
  fake.active = fake.waiting
  install()
  expect(onReady).toHaveBeenCalledExactlyOnceWith(fake.waiting)
})

test('looks for a new version when the person comes back, until it is stopped', () => {
  const fake = new FakeRegistration()
  fake.update.mockRejectedValueOnce(new Error('offline'))
  stop = watchForUpdate(asRegistration(fake), vi.fn())
  document.dispatchEvent(new Event('visibilitychange'))
  expect(fake.update).toHaveBeenCalledTimes(1)
  stop()
  document.dispatchEvent(new Event('visibilitychange'))
  expect(fake.update).toHaveBeenCalledTimes(1)
})
