/**
 * @jest-environment node
 */
import { isLocalRequest } from './isLocalRequest.js'

test.each([
  [{ host: 'localhost:3001' }, true],
  [{ host: 'localhost:3001', origin: 'http://localhost:8080' }, true],
  [{ host: '127.0.0.1:3001', origin: 'http://workout-planner.local' }, true],
  [{ host: '[::1]:3001' }, true],
  [{ host: 'localhost:3001', origin: 'https://example.com' }, false],
  [{ host: 'localhost:3001', origin: 'https://localhost.example.com' }, false],
  [{ host: 'localhost:3001', origin: 'null' }, false],
  [{ host: 'example.com:3001' }, false],
  [{}, false]
])('%j: %s', (headers, isLocal) => { expect(isLocalRequest(headers)).toBe(isLocal) })
