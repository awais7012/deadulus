// Unit tests for the shared pure helpers, run with the Node test runner (no extra dependency):
//     node --test src/components/shared/lib.test.js
//
// These cover the "total function" contract: every helper must return something usable for hostile
// input (null, undefined, NaN, mixed types) because generated code passes exactly those values.

import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cn, clamp, slugify, formatDate, daysBetween, groupBy, uniqueBy, sum, sortBy, matchesQuery,
  validate, validators,
} from './lib.js'

test('cn joins only the strings it is given', () => {
  assert.equal(cn('a', false, undefined, null, '', 'b'), 'a b')
  assert.equal(cn(['a', ['b', 'c']]), 'a b c')
  assert.equal(cn(), '')
})

test('clamp returns the minimum for hostile input', () => {
  assert.equal(clamp(NaN, 0, 100), 0)
  assert.equal(clamp(undefined, 5, 10), 5)
  assert.equal(clamp(150, 0, 100), 100)
  assert.equal(clamp(-3, 0, 100), 0)
  assert.equal(clamp('42', 0, 100), 42)
})

test('slugify always returns a usable id', () => {
  assert.equal(slugify('Ethiopian Roast!'), 'ethiopian-roast')
  assert.equal(slugify('   '), 'item')
  assert.equal(slugify(null), 'item')
  assert.equal(slugify('Café ☕️'), 'cafe')
})

test('formatDate never prints "Invalid Date"', () => {
  assert.equal(formatDate('not a date'), '—')
  assert.equal(formatDate(null), '—')
  assert.equal(formatDate(new Date('2026-02-01T00:00:00Z'), '—', 'en-US').includes('2026'), true)
})

test('daysBetween handles unparseable input', () => {
  assert.equal(daysBetween('nope'), null)
  assert.equal(daysBetween('2026-01-01T00:00:00Z', '2026-01-03T00:00:00Z'), 2)
})

test('groupBy and uniqueBy are total', () => {
  const rows = [{ id: 1, k: 'a' }, { id: 2, k: 'a' }, { id: 1, k: 'b' }, null]
  assert.deepEqual(Object.keys(groupBy(rows, 'k')), ['a', 'b', 'other'])
  assert.equal(uniqueBy(rows, 'id').length, 3)
  assert.deepEqual(groupBy(undefined, 'k'), {})
  assert.deepEqual(uniqueBy(null, 'id'), [])
})

test('sum ignores non-finite values', () => {
  assert.equal(sum([{ p: 1 }, { p: 2 }, { p: NaN }, {}, null], 'p'), 3)
  assert.equal(sum([1, 2, '3'], (x) => x), 6)
})

test('sortBy tolerates missing keys and does not mutate the input', () => {
  const rows = [{ n: 'b' }, { n: undefined }, { n: 'a' }]
  const sorted = sortBy(rows, 'n')
  assert.equal(sorted[0].n, 'a')
  assert.equal(sorted[2].n, undefined)     // missing values sort last
  assert.equal(rows[0].n, 'b')             // original untouched
  assert.deepEqual(sortBy(null, 'n'), [])
})

test('matchesQuery is case-insensitive and scoped to the given fields', () => {
  const item = { name: 'Ethiopian Roast', category: 'Coffee' }
  assert.equal(matchesQuery(item, 'ethi'), true)
  assert.equal(matchesQuery(item, 'COFFEE', ['category']), true)
  assert.equal(matchesQuery(item, 'coffee', ['name']), false)
  assert.equal(matchesQuery(item, ''), true)
  assert.equal(matchesQuery(null, 'x'), false)
})

test('validators return a message or null, never throw', () => {
  assert.equal(validators.required(''), 'This field is required.')
  assert.equal(validators.required('ok'), null)
  assert.equal(validators.email('nope'), 'Enter a valid email address.')
  assert.equal(validators.email('a@b.co'), null)
  assert.equal(validators.minLength(3)('ab'), 'Please use at least 3 characters.')
  assert.equal(validators.number('abc'), 'Enter a number.')
  assert.equal(validators.positive(0), 'Enter a number greater than zero.')
})

test('validate runs the rules in order and stops at the first failure', () => {
  const rules = [validators.required, validators.minLength(5)]
  assert.equal(validate('', rules), 'This field is required.')
  assert.equal(validate('ab', rules), 'Please use at least 5 characters.')
  assert.equal(validate('abcdef', rules), null)
})
