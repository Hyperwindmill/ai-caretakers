import { expect, mock, test } from 'claude-code/testing'

import { backdropScene, wrap } from './scene'

const pose = (name: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><title>${name}</title><circle cx="100" cy="100" r="50"/></svg>`
const FILES: Record<string, string> = {
  'companion.json': '{"name":"Gufo","role":"owl","poses":{"eureka":"an idea"}}',
  'persona.md': 'Be brief.',
  'poses/idle.svg': pose('idle'),
  'poses/working.svg': pose('working'),
  'poses/error.svg': pose('error'),
  'poses/eureka.svg': pose('eureka'),
}
const BACKDROP = { plugin: 'companion', component: 'Backdrop', requestId: 'backdrop', props: { scene: 'companion', plugin: 'companion', glass: false } } as const

// The engine beneath the mod: files, a theme some app draws (or none), a pane.
function engine($: any, on: any, isDrawn: boolean) {
  const calls: string[] = []
  const file = (path: string) => FILES[path.split('/gufo/')[1] ?? '']
  mock.clock(on)
  on('fs.exists', (_: any, e: any) => ({ value: file(e.path) !== undefined }))
  on('fs.read', (_: any, e: any) => ({ value: file(e.path) }))
  on('tool.register', (_: any, e: any) => ({ value: { tool: e.name } }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.state', (_: any, e: any) => ({ status: e.status }))
  on('theme.set', () => (calls.push('theme.set'), { value: isDrawn ? { isDrawn, requestId: 'backdrop' } : { isDrawn, reason: 'no app' } }))
  on('theme.clear', () => (calls.push('theme.clear'), { value: { isDrawn: false, reason: 'cleared' } }))
  on('ui.open', () => (calls.push('ui.open'), { value: { isPlaced: true } }))
  on('ui.close', () => (calls.push('ui.close'), { value: undefined }))
  return calls
}
const activate = ($: any, name: string) => $.tool.call({ tool: 'mcp__companion__activate', name })

test('the backdrop follows the session, shows a pose with its line, and goes when turned off', async ($, on) => {
  const calls = engine($, on, true)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await activate($, 'gufo')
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

test('where no app draws a backdrop the pane opens', async ($, on) => {
  const calls = engine($, on, false)
  await activate($, 'gufo')
  expect(calls).toEqual(['theme.set', 'ui.open'])
})

test('turning off with no companion leaves the theme alone', async ($, on) => {
  const calls = engine($, on, true)
  await activate($, 'off')
  expect(calls).toEqual(['ui.close'])
})

test('a line is wrapped, a long word cut, and what precedes the pose dropped', async () => {
  expect(wrap('uno due tre', 7)).toEqual(['uno due', 'tre'])
  expect(wrap('abcdefgh', 3)).toEqual(['abc', 'def', 'gh'])
  expect(backdropScene('<?xml version="1.0"?><svg viewBox="0 0 200 200"/>', '').includes('<?xml')).toBe(false)
})
