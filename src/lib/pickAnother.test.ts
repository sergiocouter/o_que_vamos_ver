import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pickAnother } from './pickAnother.ts'

test('nunca repete o canal atual e cobre todos os outros', () => {
  const seen = new Set<number>()
  for (const r of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) {
    const next = pickAnother(4, 2, () => r)
    assert.notEqual(next, 2)
    assert.ok(next >= 0 && next < 4)
    seen.add(next)
  }
  assert.deepEqual([...seen].sort(), [0, 1, 3])
})

test('com um canal só (ou nenhum), fica no 0', () => {
  assert.equal(pickAnother(1, 0), 0)
  assert.equal(pickAnother(0, 0), 0)
})
