import test from 'node:test'
import assert from 'node:assert/strict'
import { feedIcs, feedLinks, feedToken } from '../lib/calendar-feed.ts'

test('feedIcs writes one event per plan with place and group', () => {
  const ics = feedIcs(
    [
      { id: 'p1', title: 'Friday dinner', starts_at: '2026-12-04T23:30:00Z', note: null, booked_under: 'Aidan', booking_ref: null, party: 4, group: 'Us', place: 'Hana Ramen', address: '1 Queen St W, Toronto' },
      { id: 'p2', title: 'No time yet', starts_at: '', note: null, booked_under: null, booking_ref: null, party: null, group: null, place: null, address: null },
    ],
    new Date('2026-11-27T12:00:00Z'),
  )
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 1)
  assert.match(ics, /SUMMARY:Friday dinner · Hana Ramen/)
  assert.match(ics, /DTSTART:20261204T233000Z/)
  assert.match(ics, /LOCATION:1 Queen St W\\, Toronto/)
  assert.match(ics, /DESCRIPTION:With Us\\nBooked under Aidan · 4 people/)
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'))
})

test('feedToken only takes a uuid', () => {
  assert.equal(feedToken('6F1E2D3C-1234-4abc-9def-0123456789ab.ics'), '6f1e2d3c-1234-4abc-9def-0123456789ab')
  assert.equal(feedToken('../etc'), null)
})

test('feedLinks gives webcal and Google', () => {
  const links = feedLinks('https://crumbs.example', 'abc')
  assert.equal(links.webcal, 'webcal://crumbs.example/api/calendar/abc.ics')
  assert.match(links.google, /cid=webcal%3A%2F%2F/)
})
