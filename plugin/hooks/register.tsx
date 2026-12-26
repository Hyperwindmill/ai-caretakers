import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Active, Mood, Walk } from '../types'
import { STATE_POSES, currentId, currentPose, isSlug, personaSection } from './pack'
import { backdropScene } from './scene'
import { REST, goBack, hurryHome, isHome, setOut } from './wander'

const PANE = 'companion'
const SCENE = 'companion'
const GLASS = { blur: 0, opacity: 0.75 } // how much the panels veil the avatar: the text stays readable
const TOOL = 'mcp__companion__pose'
const ACTIVATE = 'mcp__companion__activate'
const FLASH_MS = 8000 // how long an expressive pose or an error stays up

const active = atom({ plugin: 'companion', key: 'active' } as const, null as Active | null, { shape: 'active-1' })
const mood = atom({ plugin: 'companion', key: 'mood' } as const, { state: 'idle', flash: null } as Mood, { shape: 'mood-1' })
const walk = atom({ plugin: 'companion', key: 'walk' } as const, REST as Walk, { shape: 'walk-1' })

// The person's own companions first, then those shipped with the plugin. Their
// folder is outside the plugin's, which an update replaces.
async function packDir($: any, packs: string, id: string): Promise<string> {
  const home = (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE'))
  const own = `${packs || `${home}/.claude/companions`}/${id}`
  return (await $.fs.exists(`${own}/companion.json`)) ? own : `${$.plugin.root}/companions/${id}`
}

async function load($: any, packs: string, asked: string): Promise<Active> {
  let id = asked
  let dir = await packDir($, packs, id)
  if (!(await $.fs.exists(`${dir}/companion.json`))) {
    id = currentId(asked)
    dir = await packDir($, packs, id)
  }
  const meta = JSON.parse(String(await $.fs.read(`${dir}/companion.json`)))
  const svgs: Record<string, string> = {}
  for (const pose of [...STATE_POSES, ...Object.keys(meta.poses ?? {})]) {
    const file = `${dir}/poses/${pose}.svg`
    if (await $.fs.exists(file)) svgs[pose] = String(await $.fs.read(file))
  }
  if (!svgs.idle) throw new Error(`${dir}/poses/idle.svg is missing`)
  return { id, name: String(meta.name ?? id), role: String(meta.role ?? ''), persona: String(await $.fs.read(`${dir}/persona.md`)), poses: meta.poses ?? {}, svgs }
}

function offerTool($: any, a: Active) {
  return $.tool.register({
    name: 'pose',
    title: `${a.name}: pose`,
    description: `Show an expressive pose on the avatar of ${a.name}, the active companion, for a few seconds.`,
    inputSchema: {
      type: 'object',
      properties: {
        pose: { type: 'string', enum: Object.keys(a.poses).filter(pose => pose in a.svgs) },
        line: { type: 'string', maxLength: 80, description: 'A short line in the companion\'s voice, shown beside the avatar.' },
      },
      required: ['pose'],
    },
    isDeferred: false,
    isReadOnly: true,
    isConcurrencySafe: true,
  })
}

// Seats the avatar: behind the conversation, or in the pane where the person
// chose it or where no attached app draws a backdrop (a terminal, say).
async function show($: any, a: Active, options: Record<string, unknown>) {
  if (options.seat !== 'pane' && (await $.theme.set({ backdrop: { scene: SCENE, glass: GLASS } })).isDrawn) {
    if (options.wander !== false) roam($, atHome())
    return
  }
  await $.ui.open({ id: PANE, title: a.name })
}

// How long the avatar stays put: at home, then away.
const atHome = () => 25000 + Math.random() * 35000
const away = () => 6000 + Math.random() * 6000

// Now and then the avatar leaves its corner, and comes back. It does so only
// while the session is idle and it has nothing to show.
let roaming = 0 // the newest round; an older one stops
function roam($: any, wait: number) {
  const round = ++roaming
  $.clock.after(wait, () => wander($, round))
}

async function wander($: any, round: number) {
  const { state, flash: shown } = await read($, mood)
  const now = await $.clock.now()
  if (round !== roaming || !(await read($, active))) return
  if (state !== 'idle' || (shown && shown.until > now)) return roam($, atHome())
  const was = await read($, walk)
  const out = isHome(was, now)
  const next = out ? setOut(Math.random(), now) : goBack(was, now)
  await update($, walk, () => next)
  roam($, next.ms + (isHome(next, now + next.ms) ? atHome() : away()))
}

async function comeHome($: any) {
  const now = await $.clock.now()
  await update($, walk, w => hurryHome(w, now))
}

// The persona lives in the conversation, so a compaction can thin it or drop it.
// When what the model reads no longer holds it whole, it is sent again.
let keeping = false // tools called together would each send it
async function keepPersona($: any) {
  if (keeping) return
  keeping = true
  try {
    const a = await read($, active)
    if (a) await resendPersona($, a)
  } finally {
    keeping = false
  }
}

async function resendPersona($: any, a: Active) {
  const persona = personaSection(a, TOOL)
  const seen = JSON.stringify(await $.session.messages({ as: 'api' }))
  if (seen.includes(JSON.stringify(persona).slice(1, -1))) return
  const text = `The companion the user turned on is still active, but the conversation no longer holds its persona. Go on in character, without greeting again.\n\n${persona}`
  await $.session.append({ message: { type: 'user', content: [{ type: 'text', text }] } })
}

function say(text: string) {
  return { result: text } // a registered tool answers text, or a list of blocks
}

async function flash($: any, pose: string, line: string) {
  const until = (await $.clock.now()) + FLASH_MS
  await comeHome($)
  await update($, mood, m => ({ ...m, flash: { pose, line, until } }))
  // The pane redraws on a write, so the flash is taken down by one.
  $.clock.after(FLASH_MS, () => update($, mood, m => (m.flash?.until === until ? { ...m, flash: null } : m)))
}

export const register: Register = (on, options) => {
  on('session.start', async ($, e, next) => {
    await $.tool.register({
      name: 'activate',
      title: 'Companion: activate',
      description: 'Turn this session into a companion (a persona with an animated avatar), or turn it off. Call it only when the companion skill says so.',
      inputSchema: { type: 'object', properties: { name: { type: 'string', description: 'The companion\'s folder name, or "off".' } }, required: ['name'] },
    })
    const a = await read($, active) // set again after a reload or a resume
    if (a) {
      await offerTool($, a)
      void show($, a, options) // a resume brings no theme back
    }
    return next(e)
  })

  // The switch. The built-in security plugin passes a mod's skill.prompt and
  // prompt.compose hooks by, so the skill asks the model to call this tool and
  // the persona reaches it as the tool's result.
  on('tool.run', { tool: ACTIVATE }, async ($, e) => {
    const name = String((e as unknown as { name?: string }).name ?? '').trim().toLowerCase()
    if (name === 'off') {
      const was = await read($, active)
      await update($, active, () => null)
      await update($, walk, () => REST)
      await $.ui.close({ id: PANE })
      // This clears the session's theme, whoever set it: only when it can be ours.
      if (was && options.seat !== 'pane') await $.theme.clear()
      return say('The companion is off: from now on answer as yourself, with no persona. Say so in one line.')
    }
    if (!isSlug(name)) return { deny: `"${name}" is not a companion name.` }
    const a = await load($, String(options.packs ?? ''), name)
    await update($, active, () => a)
    await offerTool($, a)
    await show($, a, options)
    return say(`${personaSection(a, TOOL)}\n\nThe companion is now active. Greet the user in character, in one line.`)
  }).catch((_, e) => ({ deny: `The companion "${(e as unknown as { name?: string }).name}" could not be loaded: is its folder there, with companion.json, persona.md and poses/idle.svg?` }))

  // Looked at before each prompt, so the turn it opens has the persona, and at
  // each tool call, for a compaction inside a turn. The security plugin passes a
  // mod's session.compact and classic.SessionStart hooks by, and what turn.start
  // appends waits for the turn after.
  on('prompt.submit', async ($, e, next) => {
    await keepPersona($)
    return next(e)
  }).catch(($, e, next) => next(e))

  on('session.state', async ($, e, next) => {
    if (await read($, active)) {
      const state: Mood['state'] = e.status === 'busy' ? 'working' : e.status
      await update($, mood, m => (m.state === state ? m : { ...m, state }))
      if (state !== 'idle') await comeHome($)
    }
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    if (e.agentId === undefined) await keepPersona($)
    const ran = await next(e)
    if (ran.deny === undefined && ran.isError === true && (await read($, active))) await flash($, 'error', '')
    return ran
  }).catch(($, e, next) => next(e)) // the avatar never stands in a tool call's way

  on('tool.run', { tool: TOOL }, async ($, e) => {
    const a = await read($, active)
    const { pose, line } = e as unknown as { pose: string; line?: string }
    if (!a || !(pose in a.svgs)) return { deny: `No pose "${pose}" on the active companion.` }
    await flash($, pose, String(line ?? '').slice(0, 80))
    return say(`Avatar shows ${pose}.`)
  }).catch(() => ({ deny: 'The avatar could not change pose.' }))

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.props.plugin !== $.plugin.name || e.props.scene !== SCENE) return next(e)
    const a = await read($, active)
    const els = $.ui.resolve(e)
    if (!a || !('Svg' in els)) return next(e)
    const now = await $.clock.now()
    const { pose, line } = currentPose(await read($, mood), a.svgs, now)
    return <els.Svg source={backdropScene(a.svgs[pose]!, line, await read($, walk), now)} alt={`${a.name}: ${pose}`} />
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e)
    const { Box, Text } = els
    const a = await read($, active)
    if (!a) return <Text dimColor>No companion is active.</Text>
    const { pose, line } = currentPose(await read($, mood), a.svgs, await $.clock.now())
    const Svg = 'Svg' in els ? els.Svg : null

    return (
      <Box flexDirection="column" alignItems="center" gap={1}>
        {Svg ? <Svg source={a.svgs[pose]!} alt={`${a.name}: ${pose}`} width={200} height={200} /> : <Text>[{pose}]</Text>}
        <Text weight="semibold">{a.name}</Text>
        <Text size="caption" dimColor>{a.role}</Text>
        {line ? <Text>“{line}”</Text> : null}
      </Box>
    )
  })
}
