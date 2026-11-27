import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readAction } from '../lib/notification-actions.ts'

const id = '3f1c8a52-1111-4a2b-9c3d-123456789abc'

test('only buttons Crumbs sent are acted on', () => {
  assert.deepEqual(readAction({ kind: 'access', id, action: 'yes' }), { kind: 'access', id, answer: 'yes' })
  assert.equal(readAction({ kind: 'access', id, action: 'later' }), null) // Not now does nothing
  assert.equal(readAction({ kind: 'access', id, action: 'no' }), null) // nobody is turned away from a notification
  assert.deepEqual(readAction({ kind: 'rsvp', id, action: 'no' }), { kind: 'rsvp', id, answer: 'no' })
  assert.equal(readAction({ kind: 'rsvp', id: 'x', action: 'yes' }), null)
  assert.equal(readAction({ kind: 'delete', id, action: 'yes' }), null)
  assert.equal(readAction(null), null)
})
