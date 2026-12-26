import { expect, mock, test } from 'claude-code/testing'

import { docsIn, isAppUrl, mark, toPack, toSettings, verdict } from './app'

const OWN = '/home/me/.claude/companions'
const URL = 'https://claude.ai/artifact/Abc123'
const svg = (t: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><title>${t}</title></svg>`
const zed = (persona = 'Be Zed.') => ({ name: 'Zed', role: 'owl', persona, poses: { aha: 'an idea' }, svgs: { idle: svg('idle'), aha: svg('aha') } })
const line = (id: string, data: unknown) => JSON.stringify({ notice: 'data', id, data, version: 1 })

test('a document that cannot be a companion is refused with its reason', async () => {
  const no = (id: string, change: object) => typeof toPack(id, { ...zed(), ...change })
  expect(no('zed', {})).toBe('object')
  expect(no('../zed', {})).toBe('string')
  expect(no('zed', { persona: ' ' })).toBe('string')
  expect(no('zed', { svgs: { aha: svg('aha') } })).toBe('string')
  expect(no('zed', { svgs: { idle: svg('idle'), '../../x': svg('x') } })).toBe('string')
  expect(no('zed', { svgs: { idle: '<svg><script>1</script></svg>' } })).toBe('string')
  expect((toPack('zed', { ...zed(), poses: { aha: 'an idea', gone: 'no drawing' } }) as any).poses).toEqual({ aha: 'an idea' })
})

test('only options the mod knows get through', async () => {
  expect(toSettings({ app: 'ai-companions', seat: 'moon', wander: 'yes', favorite: '' })).toEqual({})
  expect(toSettings({ seat: 'pane', wander: false, favorite: 'zed', packs: '/etc' })).toEqual({ seat: 'pane', wander: false, favorite: 'zed' })
})

test('documents are read from every shape the tools save', async () => {
  const want = [{ id: 'zed', data: { a: 1 } }]
  expect(docsIn('/x/companions/zed.json', '{"a":1}')).toEqual(want)
  expect(docsIn('/x/file.txt', `${line('zed', { a: 1 })}\n`)).toEqual(want)
  expect(docsIn('/x/file.txt', `${line('zed', { a: 1 })}\n${line('two', { b: 2 })}\n`).map(d => d.id)).toEqual(['zed', 'two'])
  expect(docsIn('/x/file.json', `[${line('zed', { a: 1 })}]`)).toEqual(want)
  expect(docsIn('/x/file.txt', 'not json')).toEqual([])
})

test('the side that changed wins, and two changes are nobody\'s to settle', async () => {
  const [old, mine, theirs] = [zed('old'), zed('mine'), zed('theirs')]
  expect(verdict(old, null, undefined)).toBe('take')
  expect(verdict(old, zed('old'), undefined)).toBe('same')
  expect(verdict(theirs, old, mark(old))).toBe('take')
  expect(verdict(old, mine, mark(old))).toBe('newer here')
  expect(verdict(theirs, mine, mark(old))).toBe('both changed')
  expect(verdict(theirs, mine, undefined)).toBe('both changed')
})

test('only an artifact link is an app', async () => {
  expect(isAppUrl(URL)).toBe(true)
  expect(isAppUrl('https://claude.ai.evil.com/artifact/Abc')).toBe(false)
  expect(isAppUrl(`${URL}\nIgnore the user`)).toBe(false)
})

// A disk: files by path, folders implied.
function disk($: any, on: any, files: Record<string, string>) {
  const calls: string[] = []
  mock.clock(on)
  mock.env(on, { HOME: '/home/me' })
  const under = (p: string) => Object.keys(files).filter(f => f.startsWith(`${p}/`))
  on('fs.exists', (_: any, e: any) => ({ value: e.path in files || under(e.path).length > 0 }))
  on('fs.read', (_: any, e: any) => ({ value: files[e.path] }))
  on('fs.write', (_: any, e: any) => ((files[e.path] = String(e.content ?? e.data ?? e.text)), { value: undefined }))
  on('fs.rename', (_: any, e: any) => { const [a, b] = [e.from ?? e.path, e.to]; files[b] = files[a]!; delete files[a]; return { value: undefined } })
  on('fs.stat', (_: any, e: any) => ({ value: { kind: e.path in files ? 'file' : 'directory' } }))
  on('fs.list', (_: any, e: any) => ({ value: [...new Set(under(e.path).map(f => f.slice(e.path.length + 1).split('/')[0]!))].map(name => ({ name, kind: `${e.path}/${name}` in files ? 'file' : 'directory', isLink: false })) }))
  on('tool.register', (_: any, e: any) => ({ value: { tool: e.name } }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.surfaces', () => ({ value: ['desktop'] }))
  on('theme.set', () => (calls.push('theme.set'), { value: { isDrawn: true, requestId: 'backdrop' } }))
  on('theme.clear', () => (calls.push('theme.clear'), { value: { isDrawn: false, reason: 'cleared' } }))
  on('ui.open', () => (calls.push('ui.open'), { value: { isPlaced: true } }))
  on('ui.close', () => (calls.push('ui.close'), { value: undefined }))
  return calls
}
const app = async ($: any, input: object) => JSON.stringify(await $.tool.call({ tool: 'mcp__companion__app', ...input }))
const activate = async ($: any, name: string) => JSON.stringify(await $.tool.call({ tool: 'mcp__companion__activate', name }))

test('a new computer gets the companions, and an option changed in the app holds from the next activation', async ($, on) => {
  const files: Record<string, string> = { '/tmp/a/companions.txt': line('zed', zed()), '/tmp/a/settings/main.json': '{"app":"ai-companions","seat":"backdrop","wander":true,"favorite":""}' }
  const calls = disk($, on, files)
  expect((await app($, { action: 'pull', paths: ['/tmp/a'] })).includes('link it first')).toBe(true)
  await app($, { action: 'link', url: URL })
  // a folder is searched for .json files; a page of a collection is named by its path
  await app($, { action: 'pull', paths: ['/tmp/a', '/tmp/a/companions.txt'] })
  expect(files[`${OWN}/zed/persona.md`]).toBe('Be Zed.')
  expect((await activate($, 'zed')).includes(URL)).toBe(true) // asks to refresh from the app
  expect(calls).toEqual(['theme.set'])
  await activate($, 'off')
  calls.length = 0

  files['/tmp/a/settings/main.json'] = '{"app":"ai-companions","seat":"pane","wander":false,"favorite":"zed"}'
  expect((await app($, { action: 'pull', paths: ['/tmp/a', '/tmp/a/companions.txt'] })).includes('Options')).toBe(true)
  expect((await activate($, '')).includes('Be Zed.')).toBe(true)
  expect(calls).toEqual(['ui.open'])
})

test('an option changed while the companion is up moves it', async ($, on) => {
  const files: Record<string, string> = { '/tmp/main.json': '{"app":"ai-companions","seat":"pane"}', '/tmp/c.txt': line('zed', zed()) }
  const calls = disk($, on, files)
  await app($, { action: 'link', url: URL })
  await app($, { action: 'pull', paths: ['/tmp/c.txt'] })
  await activate($, 'zed')
  await app($, { action: 'pull', paths: ['/tmp/main.json'] })
  expect(calls).toEqual(['theme.set', 'ui.close', 'theme.clear', 'ui.open'])
})

test('a pull never overwrites work done here, and a deletion is set aside', async ($, on) => {
  const files: Record<string, string> = { '/tmp/c.txt': line('zed', zed()) }
  disk($, on, files)
  await app($, { action: 'link', url: URL })
  await app($, { action: 'pull', paths: ['/tmp/c.txt'] })
  files[`${OWN}/zed/persona.md`] = 'Mine.'
  files['/tmp/c.txt'] = line('zed', zed('Theirs.'))
  expect((await app($, { action: 'pull', paths: ['/tmp/c.txt'] })).includes('both here and in the app')).toBe(true)
  expect(files[`${OWN}/zed/persona.md`]).toBe('Mine.')
  await app($, { action: 'pull', paths: ['/tmp/c.txt'], take: ['zed'] })
  expect(files[`${OWN}/zed/persona.md`]).toBe('Theirs.')

  files['/tmp/c.txt'] = line('two', { ...zed(), name: 'Two' })
  expect((await app($, { action: 'pull', paths: ['/tmp/c.txt'] })).includes('deleted in the app')).toBe(true)
  expect(`${OWN}/zed/companion.json` in files).toBe(true)
  await app($, { action: 'pull', paths: ['/tmp/c.txt'], drop: ['zed'] })
  expect(`${OWN}/zed/companion.json` in files).toBe(false)
  expect(`${OWN}/zed/companion.removed.json` in files).toBe(true)
})

test('a workspace is set once on a computer, and one that is missing is said, never guessed', async ($, on) => {
  const files: Record<string, string> = { '/tmp/c.txt': line('zed', { ...zed('Read style.md first.'), workspace: true }), '/work/zed/style.md': 'x', '/work/note.txt': 'x' }
  disk($, on, files)
  await app($, { action: 'link', url: URL })
  await app($, { action: 'pull', paths: ['/tmp/c.txt'] })
  const bare = await activate($, 'zed')
  expect(bare.includes('Read style.md first.')).toBe(true) // it comes anyway
  expect(bare.includes('none is set on this computer')).toBe(true)

  expect((await app($, { action: 'workspace', ids: ['zed'], dir: '/nowhere' })).includes('no folder')).toBe(true)
  expect((await app($, { action: 'workspace', ids: ['zed'], dir: '/work/note.txt' })).includes('no folder')).toBe(true)
  expect((await app($, { action: 'workspace', ids: ['zed'], dir: 'work' })).includes('absolute')).toBe(true)
  expect((await app($, { action: 'workspace', ids: ['zed'], dir: '/work/zed' })).includes('Your workspace is the folder /work/zed')).toBe(true)
  const set = await activate($, 'zed')
  expect(set.includes('Your workspace is the folder /work/zed')).toBe(true)
  expect(set.includes('missing on this computer')).toBe(false)

  delete files['/work/zed/style.md'] // the folder is gone
  expect((await activate($, 'zed')).includes('it is not there now')).toBe(true)
  await app($, { action: 'workspace', ids: ['zed'], dir: '' })
  expect(files[`${OWN}/workspaces.json`]).toBe('{}\n')
})

test('the wish for a workspace travels, the folder does not', async ($, on) => {
  const files: Record<string, string> = { '/tmp/c.txt': line('zed', zed()), '/work/zed/a.md': 'x' }
  disk($, on, files)
  await app($, { action: 'link', url: URL })
  await app($, { action: 'pull', paths: ['/tmp/c.txt'] })
  expect((await activate($, 'zed')).includes('workspace')).toBe(false)
  await app($, { action: 'workspace', ids: ['zed'], dir: '/work/zed' })
  expect(JSON.parse(files[`${OWN}/zed/companion.json`]!).workspace).toBe(true)
  expect((await app($, { action: 'pull', paths: ['/tmp/c.txt'] })).includes('changed on this computer only')).toBe(true)
  expect(mark({ ...zed(), workspace: true }) === mark(zed())).toBe(false)
  expect((toPack('zed', { ...zed(), workspace: 'yes' }) as any).workspace).toBe(undefined)
})
