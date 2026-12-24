import '@testing-library/jest-dom/vitest'
import { afterEach, expect } from 'vitest'
import * as matchers from 'vitest-axe/matchers'
import { forgetStore } from '../data/store/userStore'

expect.extend(matchers)

// Each test has its own empty IndexedDB
afterEach(forgetStore)

// jsdom has no modal dialogs yet. Tests that run without a page have no dialogs at all
if (typeof HTMLDialogElement !== 'undefined') {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) { this.open = true }
}
