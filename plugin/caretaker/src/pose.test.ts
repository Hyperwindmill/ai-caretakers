import { expect, test } from 'claude-code/testing'

import { toFlash } from './pose'

const pack = { svgs: { idle: 'i', plan: 'p' } }

test('a pose the companion draws is shown for a while, with its line cut', () => {
  expect(toFlash({ pose: 'plan', line: 'x'.repeat(100) }, pack, 1000)).toEqual({ pose: 'plan', line: 'x'.repeat(80), until: 9000 })
  expect(toFlash({ pose: 'plan', line: 7 }, pack, 0)?.line).toBe('')
})

test('anything else the agent passes shows nothing', () => {
  for (const args of [null, 'plan', {}, { pose: 'dance' }, { pose: 'constructor' }, { pose: ['plan'] }]) expect(toFlash(args, pack, 0)).toBe(null)
  expect(toFlash({ pose: 'plan' }, null, 0)).toBe(null)
})
