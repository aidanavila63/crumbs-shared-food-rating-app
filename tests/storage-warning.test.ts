import { test } from 'node:test'
import assert from 'node:assert/strict'
import { storageWarning } from '../lib/storage-warning.ts'

test('no warning under 80%', () => {
  assert.equal(storageWarning({ db_bytes: 100 * 1024 ** 2, storage_bytes: 500 * 1024 ** 2 }), null)
  assert.equal(storageWarning(null), null)
})

test('photos and database each warn from 80%', () => {
  assert.equal(
    storageWarning({ db_bytes: 0, storage_bytes: 0.85 * 1024 ** 3 }),
    'Photo storage is 85% full. The meters and what to do are in Admin.',
  )
  assert.match(storageWarning({ db_bytes: 450 * 1024 ** 2, storage_bytes: 0 })!, /^The database is 90% full/)
})
