import { expect, test } from 'claude-code/testing'

import { currentId, currentPose, isSlug, personaSection, toChoice } from './pack'

test('a name is a slug or refused', async () => {
  expect(isSlug('hoot')).toBe(true)
  expect(isSlug('../etc')).toBe(false)
  expect(isSlug('')).toBe(false)
})

test('a live flash wins, an expired one and a missing pose fall back', async () => {
  const svgs = { idle: 'i', working: 'w', eureka: 'e' }
  const flash = { pose: 'eureka', line: 'hoo', until: 100 }
  expect(currentPose({ state: 'working', flash }, svgs, 50)).toEqual({ pose: 'eureka', line: 'hoo' })
  expect(currentPose({ state: 'working', flash }, svgs, 150)).toEqual({ pose: 'working', line: '' })
  expect(currentPose({ state: 'waiting', flash: null }, svgs, 0)).toEqual({ pose: 'idle', line: '' })
})

test('the persona lists only the expressive poses the pack draws', async () => {
  const text = personaSection(
    { id: 'hoot', name: 'Hoot', role: 'owl', persona: 'Be brief.', poses: { eureka: 'an idea', dance: 'never drawn' }, svgs: { idle: 'i', eureka: 'e' } },
    'mcp__companion__pose',
  )
  expect(text.includes('- eureka: an idea')).toBe(true)
  expect(text.includes('dance')).toBe(false)
})

test('where the session may have no pose tool, the persona says so', async () => {
  const hoot = { id: 'hoot', name: 'Hoot', role: 'owl', persona: 'Be brief.', poses: { eureka: 'an idea' }, svgs: { idle: 'i', eureka: 'e' } }
  expect(personaSection(hoot, 'pose').includes('\n\nCall the pose tool for an expressive moment')).toBe(true)
  expect(personaSection(hoot, 'pose', false).includes('\n\nIf you have the pose tool, use it for an expressive moment')).toBe(true)
})

test('a renamed companion still answers to its old name', async () => {
  expect([currentId('gufo'), currentId('puntiglio'), currentId('scout'), currentId('constructor')]).toEqual(['hoot', 'quibble', 'scout', 'constructor'])
})

test('the menu names a companion, with its job when the role opens with a short one', async () => {
  expect(toChoice('hoot', { name: 'Hoot', role: 'Planner: a calm owl' }).label).toBe('Hoot · Planner')
  expect(toChoice('mio', { role: 'a very calm owl' }).label).toBe('mio')
  expect(toChoice('x', { name: 'X', role: 'Someone with a great deal to say: yes' }).label).toBe('X')
})
