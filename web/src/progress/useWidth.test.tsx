import { act, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { useWidth } from './useWidth'

afterEach(() => { vi.unstubAllGlobals() })

function Chart({ hasData }: { hasData: boolean }): ReactNode {
  const [ref, width] = useWidth<HTMLDivElement>(360)
  return hasData && <div ref={ref}>{width}</div>
}

test('measures an element that shows up after the first render, until it goes', () => {
  const resize = new Map<Element, (width: number) => void>()
  vi.stubGlobal('ResizeObserver', class {
    private readonly onResize: ResizeObserverCallback
    constructor (onResize: ResizeObserverCallback) { this.onResize = onResize }
    observe (element: Element): void {
      resize.set(element, width => { this.onResize([{ contentRect: { width } } as ResizeObserverEntry], this as unknown as ResizeObserver) })
    }
    disconnect (): void { resize.clear() }
  })
  const { rerender } = render(<Chart hasData={false} />)
  expect(resize.size).toBe(0)
  rerender(<Chart hasData />)
  act(() => { resize.forEach(to => { to(280) }) })
  expect(screen.getByText('280')).toBeInTheDocument()
  rerender(<Chart hasData={false} />)
  expect(resize.size).toBe(0)
})
