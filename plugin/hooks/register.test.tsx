import { expect, mock, test } from 'claude-code/testing'

import { backdropScene, wrap } from './scene'

const pose = (name: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><title>${name}</title><circle cx="100" cy="100" r="50"/></svg>`
const FILES: Record<string, string> = {
  'companion.json': '{"name":"Hoot","role":"owl","poses":{"eureka":"an idea"}}',
  'persona.md': 'Be brief.',
  'poses/idle.svg': pose('idle'),
  'poses/working.svg': pose('working'),
  'poses/error.svg': pose('error'),
  'poses/eureka.svg': pose('eureka'),
}
const BACKDROP = { plugin: 'companion', component: 'Backdrop', requestId: 'backdrop', props: { scene: 'companion', plugin: 'companion', glass: false } } as const

// The engine beneath the mod: files, a theme some app draws (or none), a pane.
function engine($: any, on: any, drawn: boolean | { isDrawn: boolean }, files: Record<string, string> = {}, here: string[] = ['desktop']) {
  const calls: string[] & { clock?: any } = []
  const file = (path: string) => files[path] ?? (path.startsWith('/home/me/') ? undefined : FILES[path.split('/companions/hoot/')[1] ?? ''])
  calls.clock = mock.clock(on)
  mock.env(on, { HOME: '/home/me' })
  on('fs.exists', (_: any, e: any) => ({ value: file(e.path) !== undefined || /\/companions$/.test(e.path) }))
  on('fs.read', (_: any, e: any) => ({ value: file(e.path) }))
  on('tool.register', (_: any, e: any) => ({ value: { tool: e.name } }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.state', (_: any, e: any) => ({ status: e.status }))
  on('session.surfaces', () => ({ value: [...here] }))
  on('session.attach', (_: any, e: any) => ({ clientId: e.clientId }))
  on('theme.set', () => { calls.push('theme.set'); const { isDrawn } = typeof drawn === 'object' ? drawn : { isDrawn: drawn }; return { value: isDrawn ? { isDrawn, requestId: 'backdrop' } : { isDrawn, reason: 'no app' } } })
  on('theme.clear', () => (calls.push('theme.clear'), { value: { isDrawn: false, reason: 'cleared' } }))
  on('ui.open', () => (calls.push('ui.open'), { value: { isPlaced: true } }))
  on('ui.close', () => (calls.push('ui.close'), { value: undefined }))
  return calls
}
const activate = ($: any, name: string) => $.tool.call({ tool: 'mcp__companion__activate', name })

test('the backdrop follows the session, shows a pose with its line, and goes when turned off', async ($, on) => {
  const calls = engine($, on, true)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await activate($, 'hoot')
  expect(calls).toEqual(['theme.set'])

  const ui = await $.ui.mount({ ...BACKDROP, surface: 'desktop' })
  const shown = async () => String(((await ui.find({ type: 'Svg' })) as any)?.props.source)
  expect((await shown()).includes('<title>idle</title>')).toBe(true)
  await ($ as any).session.state({ status: 'busy' })
  expect((await shown()).includes('<title>working</title>')).toBe(true)
  await ($ as any).tool.call({ tool: 'mcp__companion__pose', pose: 'eureka', line: 'Trovato <qui>' })
  const flash = await shown()
  expect(flash.includes('<title>eureka</title>')).toBe(true)
  expect(flash.includes('Trovato &lt;qui&gt;')).toBe(true)
  await ui.unmount()

  await activate($, 'off')
  expect(calls).toEqual(['theme.set', 'ui.close', 'theme.clear'])
})

test('left idle the avatar wanders off, and work calls it home', async ($, on) => {
  const { clock } = engine($, on, true)
  await activate($, 'hoot')
  const ui = await $.ui.mount({ ...BACKDROP, surface: 'desktop' })
  const scene = async () => String(((await ui.find({ type: 'Svg' })) as any)?.props.source)
  await clock.advance(20000)
  expect((await scene()).includes('companion-walk{')).toBe(false)
  await clock.advance(41000)
  expect((await scene()).includes('@keyframes companion-walk{')).toBe(true)
  await ($ as any).session.state({ status: 'busy' })
  const home = await scene()
  expect(home.includes('transform="translate(1445 830) rotate(0)"')).toBe(true)
  await clock.advance(120000)
  expect(await scene()).toBe(home) // it stays there while the session works
  await ui.unmount()
})

test('where no app draws a backdrop the pane opens', async ($, on) => {
  const calls = engine($, on, false)
  await activate($, 'hoot')
  expect(calls).toEqual(['theme.set', 'ui.open'])
})

test('turning off with no companion leaves the theme alone', async ($, on) => {
  const calls = engine($, on, true)
  await activate($, 'off')
  expect(calls).toEqual(['ui.close'])
})

test('a companion of the person takes the place of the shipped one', async ($, on) => {
  const own = '/home/me/.claude/companions/hoot'
  engine($, on, true, {
    [`${own}/companion.json`]: '{"name":"Mio","role":"mine"}',
    [`${own}/persona.md`]: 'Be mine.',
    [`${own}/poses/idle.svg`]: pose('idle'),
  })
  expect(JSON.stringify(await activate($, 'hoot')).includes('Be mine.')).toBe(true)
})

test('an old name brings the renamed companion, unless the person has one by that name', async ($, on) => {
  const own = '/home/me/.claude/companions/puntiglio'
  engine($, on, true, {
    [`${own}/companion.json`]: '{"name":"Mio","role":"mine"}',
    [`${own}/persona.md`]: 'Be mine.',
    [`${own}/poses/idle.svg`]: pose('idle'),
  })
  expect(JSON.stringify(await activate($, 'gufo')).includes('# Companion: Hoot')).toBe(true)
  expect(JSON.stringify(await activate($, 'puntiglio')).includes('# Companion: Mio')).toBe(true)
})

test('the persona is sent again when the conversation has lost it, and only then', async ($, on) => {
  engine($, on, true)
  const session = mock.session(on)
  let held: unknown[] = []
  on('session.messages', () => ({ value: held }) as any)
  const sent = () => JSON.stringify(session.appended()).split('Be brief.').length - 1
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }))
  on('tool.call', { tool: 'Read' }, () => ({ result: 'ok' }))
  const turn = () => ($ as any).prompt.submit({ text: 'hi', origin: { kind: 'human' } })
  await turn()
  expect(sent()).toBe(0) // no companion
  const answer = await activate($, 'hoot')
  held = [{ role: 'user', content: [{ type: 'tool_result', tool_use_id: 'x', content: answer.result }] }]
  await turn()
  expect(sent()).toBe(0) // still there
  held = [{ role: 'user', content: 'A summary.' }]
  await turn()
  expect(sent()).toBe(1)
  const tool = (agentId?: string) => ($ as any).tool.call({ tool: 'Read', file_path: '/a', ...(agentId ? { agentId } : {}) })
  await tool('sub')
  expect(sent()).toBe(1) // a subagent is not the companion
  await Promise.all([tool(), tool()])
  expect(sent()).toBe(2) // two tools at once, one persona
})

test('a line is wrapped, a long word cut, and what precedes the pose dropped', async () => {
  expect(wrap('uno due tre', 7)).toEqual(['uno due', 'tre'])
  expect(wrap('abcdefgh', 3)).toEqual(['abc', 'def', 'gh'])
  expect(backdropScene('<?xml version="1.0"?><svg viewBox="0 0 200 200"/>', '').includes('<?xml')).toBe(false)
})

test('a session opened again before its app is there takes the backdrop, or the pane where none is drawn', async ($, on) => {
  const seats = { isDrawn: false }
  const here: string[] = []
  const calls = engine($, on, seats, {}, here)
  await activate($, 'hoot')
  expect(calls).toEqual(['theme.set']) // no pane yet: a backdrop may still come
  here.push('desktop')
  seats.isDrawn = true
  await ($ as any).session.attach({ surface: 'desktop', clientId: 'a' })
  expect(calls).toEqual(['theme.set', 'theme.set'])
  await ($ as any).session.attach({ surface: 'mobile', clientId: 'b' })
  expect(calls).toEqual(['theme.set', 'theme.set']) // seated already
})

test('in a terminal the pane opens once it is there', async ($, on) => {
  const here: string[] = []
  const calls = engine($, on, { isDrawn: false }, {}, here)
  await activate($, 'hoot')
  here.push('terminal')
  await ($ as any).session.attach({ surface: 'terminal', clientId: 'a' })
  expect(calls).toEqual(['theme.set', 'theme.set', 'ui.open'])
})

// The kit cannot raise ui.pointer: the click itself was seen in a live session.
test('the avatar is where it was put, on this computer, until it is sent back to its corner', async ($, on) => {
  const SPOT = '/home/me/.claude/companions/spot.json'
  const files: Record<string, string> = { [SPOT]: '{"x":0.5,"y":0.25}' }
  engine($, on, true, files)
  on('fs.write', (_: any, e: any) => ((files[e.path] = String(e.content ?? e.data ?? e.text)), { value: undefined }))
  await activate($, 'hoot')
  const ui = await $.ui.mount({ ...BACKDROP, surface: 'desktop' })
  const scene = async () => String(((await ui.find({ type: 'Svg' })) as any)?.props.source)
  expect((await scene()).includes('x="-50%" y="-75%"')).toBe(true)
  await $.tool.call({ tool: 'mcp__companion__app', action: 'corner' } as any)
  expect((await scene()).includes('viewBox="0 0 1600 1000"')).toBe(true)
  await activate($, 'hoot')
  expect((await scene()).includes('viewBox="0 0 1600 1000"')).toBe(true)
  await ui.unmount()
})

// The menu above the prompt, over an engine that also lists folders.
const BAND = {
  plugin: 'companion', component: 'AbovePrompt', requestId: 'above', surface: 'desktop',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 80, scroll: { offset: 0, bodyRows: 10, contentRows: 1 }, view: {} },
} as const
async function menu($: any, on: any) {
  const own = '/home/me/.claude/companions/mia'
  const files: Record<string, string> = {
    [`${own}/companion.json`]: '{"name":"Mia","role":"Tester: a cat"}',
    [`${own}/persona.md`]: 'Be curious.',
    [`${own}/poses/idle.svg`]: pose('mia'),
  }
  const calls = engine($, on, true, files)
  on('fs.list', (_: any, e: any) => ({ value: (e.path.startsWith('/home/me/') ? ['mia', 'spot.json'] : ['hoot', 'kit.py']).map(name => ({ name, kind: 'dir' })) }))
  const toasts: string[] = []
  on('ui.toast', (_: any, e: any) => (toasts.push(String(e.text)), { value: undefined }))
  const session = mock.session(on)
  let held: unknown[] = []
  on('session.messages', () => ({ value: held }) as any)
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(BAND)
  const sent = () => session.appended().map((r: any) => JSON.stringify(r))
  return {
    calls, files, toasts, ui, sent, own,
    select: async () => ((await ui.find({ type: 'Select' })) as any)?.props,
    turn: async () => { await $.prompt.submit({ text: 'hi', origin: { kind: 'human' } }); held = sent().map((s: string) => JSON.parse(s).message ?? JSON.parse(s)) },
  }
}

test('the menu lists every companion, and a pick changes the avatar at once and the model at the next prompt', async ($, on) => {
  const m = await menu($, on)
  expect((await m.select()).options).toEqual([{ value: 'off', label: 'Off' }, { value: 'hoot', label: 'Hoot' }, { value: 'mia', label: 'Mia · Tester' }])
  expect((await m.select()).value).toBe('off')
  await m.ui.select({ key: 'companion', value: 'mia' })
  expect((await m.select()).value).toBe('mia')
  expect(m.calls).toEqual(['theme.set'])
  expect(m.sent().length).toBe(0)
  await m.turn()
  expect(m.sent().length).toBe(1)
  expect(m.sent()[0]!.includes('Be curious.')).toBe(true)
  await m.turn()
  expect(m.sent().length).toBe(1) // told once

  // Back to one the conversation already holds: it is told again.
  await m.ui.select({ key: 'companion', value: 'hoot' })
  await m.turn()
  await m.ui.select({ key: 'companion', value: 'mia' })
  await m.turn()
  expect(m.sent().length).toBe(3)
  expect(m.sent()[2]!.includes('Be curious.')).toBe(true)

  await m.ui.select({ key: 'companion', value: 'off' })
  expect((await m.select()).value).toBe('off')
  expect(m.calls.slice(-2)).toEqual(['ui.close', 'theme.clear'])
  await m.turn()
  expect(m.sent()[3]!.includes('with no persona')).toBe(true)
  await m.ui.unmount()
})

test('picks undone before a prompt tell the model nothing', async ($, on) => {
  const m = await menu($, on)
  await m.ui.select({ key: 'companion', value: 'hoot' })
  await m.ui.select({ key: 'companion', value: 'off' })
  await m.turn()
  expect(m.sent().length).toBe(0)
  await m.ui.unmount()
})

test('one that cannot be loaded leaves the companion as it was, and the skill keeps the menu right', async ($, on) => {
  const m = await menu($, on)
  await activate($, 'hoot')
  expect((await m.select()).value).toBe('hoot')
  delete m.files[`${m.own}/poses/idle.svg`]
  await m.ui.select({ key: 'companion', value: 'mia' })
  expect((await m.select()).value).toBe('hoot')
  expect(m.toasts.length).toBe(1)
  await m.ui.unmount()
})
