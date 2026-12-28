import { expect, test } from 'claude-code/testing'

import { type Disk, edit, isDirty, look, missing, reload, start, toDisk, toFiles, valueOf, wrote } from './edit'

const META = { name: 'Zed', role: 'Helper: a fox', workspace: true, poses: { plan: 'you have a plan', 'Bad name': 'x' } }
const disk = (meta: object = {}, persona = 'You are Zed.\n', version = '1'): Disk =>
  toDisk({ content: JSON.stringify({ ...META, ...meta }), version }, { content: persona, version })!

test('only the file with a change is written, and it keeps what the page does not show', () => {
  const named = toFiles(edit(start(disk()), 'name', ' Zoe '))
  expect(named.persona).toBe(undefined)
  expect(JSON.parse(named.meta!)).toEqual({ ...META, name: 'Zoe' })
  const posed = toFiles(edit(start(disk()), 'pose:plan', 'always'))
  expect(JSON.parse(posed.meta!)).toEqual({ ...META, poses: { ...META.poses, plan: 'always' } })
  expect(toFiles(edit(start(disk()), 'persona', 'You are Zoe.'))).toEqual({ persona: 'You are Zoe.\n' })
})

test('typing back what the file says is no change', () => {
  expect(isDirty(edit(edit(start(disk()), 'name', 'Zoe'), 'name', 'Zed'))).toBe(false)
})

test('a change made elsewhere comes in by itself only while nothing is typed', () => {
  const newer = disk({ role: 'Cook' }, 'You are Zed.\n', '2')
  expect(valueOf(look(start(disk()), newer), 'role')).toBe('Cook')
  const typed = look(edit(start(disk()), 'name', 'Zoe'), newer)
  expect(typed.isStale).toBe(true)
  expect(valueOf(typed, 'role')).toBe('Helper: a fox')
})

test('reloading keeps what was typed, and names the fields both sides changed', () => {
  const typed = edit(edit(start(disk()), 'name', 'Zoe'), 'persona', 'Mine.')
  const work = reload(look(typed, disk({ role: 'Cook' }, 'Theirs.\n', '2')), disk({ role: 'Cook' }, 'Theirs.\n', '2'))
  expect([work.isStale, valueOf(work, 'name'), valueOf(work, 'role'), valueOf(work, 'persona')]).toEqual([false, 'Zoe', 'Cook', 'Mine.'])
  expect(work.clash).toEqual(['persona'])
  expect(edit(work, 'persona', 'Theirs.\n').clash).toEqual([])
  expect(JSON.parse(toFiles(work).meta!).role).toBe('Cook')
})

test('what is typed while a save runs stays to be saved', () => {
  const sent = edit(edit(start(disk()), 'name', 'Zoe'), 'persona', 'New.')
  const { meta, persona } = toFiles(sent)
  const later = edit(sent, 'name', 'Zoey')
  const work = wrote(wrote(later, sent.draft, { persona: persona! }, '2'), sent.draft, { meta: meta! }, '3')
  expect(work.draft).toEqual({ name: 'Zoey' })
  expect([work.disk.personaVersion, work.disk.metaVersion]).toEqual(['2', '3'])
})

test('an emptied field is not saved, and a broken companion.json cannot be edited', () => {
  expect(missing(edit(start(disk()), 'role', ' ')) !== null).toBe(true)
  expect(missing(edit(start(disk()), 'role', 'Cook'))).toBe(null)
  expect(toDisk({ content: '{', version: '1' }, { content: '', version: '1' })).toBe(null)
})
