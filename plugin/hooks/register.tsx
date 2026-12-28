import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Active, AppLink, Choice, Mood, Pack, Settings, Spot, Walk } from '../types'
import { docsIn, isAppUrl, mark, refreshNote, toPack, toSettings, verdict } from './app'
import { STATE_POSES, currentId, currentPose, isSlug, personaSection, toChoice, workspaceNote } from './pack'
import { backdropScene } from './scene'
import { REST, goBack, hurryHome, isHome, land, setOut, spotAt, toSpot } from './wander'

const PANE = 'companion'
const SCENE = 'companion'
// No veil from the app: it fades out beside the text through a mask, and one of
// the window's own color leaves faint vertical stripes there, from the rounding.
// The scene fades the avatar instead, where it is behind the text.
const GLASS = { blur: 0, opacity: 0 }
const TOOL = 'mcp__companion__pose'
const ACTIVATE = 'mcp__companion__activate'
const APP = 'mcp__companion__app'
const PAGE = ['index.html', 'app.css', 'app.js'] // the app's own files, in the plugin's app folder
const OFF = 'off' // the word that turns the companion off, here and in the skill
const FLASH_MS = 8000 // how long an expressive pose or an error stays up

const active = atom({ plugin: 'companion', key: 'active' } as const, null as Active | null, { shape: 'active-1' })
// The active companion's id, kept with the conversation: the rest of the state
// ends with the process, and a session opened again starts from this.
const who = atom({ plugin: 'companion', key: 'who' } as const, '', { shape: 'who-1' })
// The companion the model was last told it is, '' for none. The menu changes the
// companion with no word to the model, so the next prompt has to tell it.
const told = atom({ plugin: 'companion', key: 'told' } as const, null as string | null, { shape: 'told-1' })
const roster = atom({ plugin: 'companion', key: 'roster' } as const, [] as Choice[], { shape: 'roster-1' })
const mood = atom({ plugin: 'companion', key: 'mood' } as const, { state: 'idle', flash: null } as Mood, { shape: 'mood-1' })
const spot = atom({ plugin: 'companion', key: 'spot' } as const, null as Spot | null, { shape: 'spot-1' })
const walk = atom({ plugin: 'companion', key: 'walk' } as const, REST as Walk, { shape: 'walk-1' })

// The person's own folder, outside the plugin's, which an update replaces. It
// holds one folder per companion, app.json (which app holds them) and
// settings.json (the app's options); and, for this computer alone,
// workspaces.json (each companion's folder) and spot.json (where the avatar was
// put).
async function home($: any, options: Record<string, unknown>): Promise<string> {
  if (options.packs) return String(options.packs)
  return `${(await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE'))}/.claude/companions`
}

async function readJson($: any, path: string): Promise<any> {
  return (await $.fs.exists(path)) ? JSON.parse(String(await $.fs.read(path))) : null
}
const appLink = async ($: any, own: string): Promise<AppLink | null> => readJson($, `${own}/app.json`).catch(() => null)
const folders = async ($: any, own: string): Promise<Record<string, string>> => (await readJson($, `${own}/workspaces.json`).catch(() => null)) ?? {}
const chosen = async ($: any, options: Record<string, unknown>): Promise<Record<string, unknown> & Settings> =>
  ({ ...options, ...toSettings(await readJson($, `${await home($, options)}/settings.json`).catch(() => null)) })

// A companion's folder: the person's own first, then the one shipped with the
// plugin, then the same under the name it has now.
async function packDir($: any, own: string, asked: string): Promise<{ id: string; dir: string }> {
  for (const id of [asked, currentId(asked)]) {
    for (const dir of [`${own}/${id}`, `${$.plugin.root}/companions/${id}`]) if (await $.fs.exists(`${dir}/companion.json`)) return { id, dir }
  }
  throw new Error(`no companion "${asked}"`)
}

async function readPack($: any, dir: string): Promise<Pack> {
  const meta = JSON.parse(String(await $.fs.read(`${dir}/companion.json`)))
  const svgs: Record<string, string> = {}
  for (const pose of [...STATE_POSES, ...Object.keys(meta.poses ?? {})]) {
    const file = `${dir}/poses/${pose}.svg`
    if (await $.fs.exists(file)) svgs[pose] = String(await $.fs.read(file))
  }
  if (!svgs.idle) throw new Error(`${dir}/poses/idle.svg is missing`)
  return { name: String(meta.name ?? ''), role: String(meta.role ?? ''), persona: String(await $.fs.read(`${dir}/persona.md`)), poses: meta.poses ?? {}, svgs, ...(meta.workspace === true ? { workspace: true as const } : {}) }
}

const isFolder = async ($: any, path: string): Promise<boolean> => (await $.fs.exists(path)) && (await $.fs.stat(path)).kind !== 'file'

async function load($: any, own: string, asked: string): Promise<Active> {
  const { id, dir } = await packDir($, own, asked)
  const pack = await readPack($, dir)
  const path = (await folders($, own))[id]
  return { ...pack, id, name: pack.name || id, ...(path ? { folder: { path, isThere: await isFolder($, path) } } : {}) }
}

async function writePack($: any, dir: string, p: Pack) {
  for (const [pose, svg] of Object.entries(p.svgs)) await $.fs.write(`${dir}/poses/${pose}.svg`, svg)
  await $.fs.write(`${dir}/persona.md`, p.persona)
  await $.fs.write(`${dir}/companion.json`, `${JSON.stringify({ name: p.name, role: p.role, ...(p.workspace ? { workspace: true } : {}), poses: p.poses }, null, 2)}\n`)
}

async function packsIn($: any, folder: string): Promise<string[]> {
  if (!(await $.fs.exists(folder))) return []
  const ids: string[] = []
  for (const { name } of await $.fs.list(folder)) if (isSlug(name) && (await $.fs.exists(`${folder}/${name}/companion.json`))) ids.push(name)
  return ids
}

// What the menu offers: the shipped companions, then the person's own; one of
// theirs under a shipped name takes its place.
async function listChoices($: any, own: string) {
  const found = new Map<string, Choice>()
  for (const folder of [`${$.plugin.root}/companions`, own]) {
    for (const id of await packsIn($, folder).catch(() => [])) {
      const meta = await readJson($, `${folder}/${id}/companion.json`).catch(() => null)
      if (meta && id !== OFF) found.set(id, toChoice(id, meta))
    }
  }
  const now = [...found.values()]
  if (JSON.stringify(now) !== JSON.stringify(await read($, roster))) await update($, roster, () => now)
}

// Writes into `dir` what the app is made of: the page with the shipped
// companions beside it, and the person's own companions as documents.
async function prepareApp($: any, own: string, dir: string, only: string[]) {
  const shipped: Record<string, Pack> = {}
  for (const id of await packsIn($, `${$.plugin.root}/companions`)) shipped[id] = await readPack($, `${$.plugin.root}/companions/${id}`)
  for (const file of PAGE) await $.fs.write(`${dir}/page/${file}`, String(await $.fs.read(`${$.plugin.root}/app/${file}`)))
  await $.fs.write(`${dir}/page/shipped.json`, JSON.stringify(shipped))
  const docs: string[] = []
  for (const id of await packsIn($, own)) {
    if (only.length && !only.includes(id)) continue
    await $.fs.write(`${dir}/docs/companions/${id}.json`, JSON.stringify(await readPack($, `${own}/${id}`)))
    docs.push(id)
  }
  return [
    `Page files, to publish together with page/index.html as the page: ${[...PAGE, 'shipped.json'].map(f => `${dir}/page/${f}`).join(', ')}.`,
    docs.length ? `The person's own companions, one document each: ${docs.map(id => `companions/${id} from ${dir}/docs/companions/${id}.json`).join(', ')}.` : 'The person has no companions of their own to send.',
  ].join('\n')
}

async function filesUnder($: any, path: string): Promise<string[]> {
  if ((await $.fs.stat(path)).kind === 'file') return [path]
  const inside: string[] = []
  for (const { name, isLink } of await $.fs.list(path)) if (!isLink) inside.push(...(await filesUnder($, `${path}/${name}`)))
  return inside.filter(f => /\.jsonl?$/.test(f))
}

// Takes what was saved from the app onto this computer. A companion edited here
// since the last time is left alone, and named, unless `take` lists it.
async function pullApp($: any, own: string, link: AppLink, paths: string[], take: string[], drop: string[]) {
  const news: string[] = []
  const synced = { ...link.synced }
  const held = new Set<string>()
  let options: Settings | null = null
  for (const file of (await Promise.all(paths.map(p => filesUnder($, p)))).flat()) {
    for (const { id, data } of docsIn(file, String(await $.fs.read(file)))) {
      if (data.app === 'ai-companions') { options = toSettings(data); continue }
      if (!data.svgs) continue
      held.add(id)
      const pack = toPack(id, data)
      if (typeof pack === 'string') { news.push(`${id}: left out, ${pack}.`); continue }
      const here = (await $.fs.exists(`${own}/${id}/companion.json`)) ? await readPack($, `${own}/${id}`).catch(() => null) : null
      const what = take.includes(id) ? 'take' : verdict(pack, here, synced[id])
      if (what === 'take') {
        await writePack($, `${own}/${id}`, pack)
        news.push(`${id}: brought here from the app.`)
      }
      if (what === 'take' || what === 'same') synced[id] = mark(pack)
      if (what === 'newer here') news.push(`${id}: changed on this computer only; the app has the older one.`)
      if (what === 'both changed') news.push(`${id}: changed both here and in the app, so nothing was replaced.`)
    }
  }
  for (const id of Object.keys(synced)) {
    if (held.has(id) || !(await $.fs.exists(`${own}/${id}/companion.json`))) continue
    if (drop.includes(id)) {
      await $.fs.rename(`${own}/${id}/companion.json`, `${own}/${id}/companion.removed.json`) // the rest stays, so it can come back
      delete synced[id]
      news.push(`${id}: set aside on this computer.`)
    } else if (held.size || options) news.push(`${id}: not among these files. If you saved the whole \`companions\` collection, it was deleted in the app: pull again with "drop": ["${id}"].`)
  }
  if (options) {
    const text = `${JSON.stringify(options, null, 2)}\n`
    if (!(await $.fs.exists(`${own}/settings.json`)) || String(await $.fs.read(`${own}/settings.json`)) !== text) {
      await $.fs.write(`${own}/settings.json`, text)
      news.push('Options: brought here from the app.')
    }
  }
  await $.fs.write(`${own}/app.json`, `${JSON.stringify({ ...link, synced }, null, 2)}\n`)
  return news
}

// Sets the folder a companion has on this computer, or forgets it. One of the
// person's own is marked as counting on a workspace, so that another computer
// says when it has none.
async function setFolder($: any, own: string, asked: string, path: string): Promise<string> {
  const { id, dir } = await packDir($, own, asked)
  const { [id]: _, ...rest } = await folders($, own)
  await $.fs.write(`${own}/workspaces.json`, `${JSON.stringify(path ? { ...rest, [id]: path } : rest, null, 2)}\n`)
  if (!path) return `${id} has no workspace on this computer any more. The folder itself was not touched.`
  const done = `The workspace of ${id} on this computer is now ${path}.`
  const meta = JSON.parse(String(await $.fs.read(`${dir}/companion.json`)))
  if (dir !== `${own}/${id}` || meta.workspace === true) return done
  await $.fs.write(`${dir}/companion.json`, `${JSON.stringify({ ...meta, workspace: true }, null, 2)}\n`)
  return `${done} It is now marked as counting on one${(await appLink($, own)) ? ': send it to the companions app, so other computers know.' : '.'}`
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
let isEarly = false // shown before any app was there: which seat it can have is still open
async function show($: any, a: Active, options: Record<string, unknown>) {
  isEarly = !(await $.session.surfaces()).length
  const kept = toSpot(await readJson($, `${await home($, options)}/spot.json`).catch(() => null))
  await update($, spot, () => kept)
  if (options.seat !== 'pane' && (await $.theme.set({ backdrop: { scene: SCENE, glass: GLASS } })).isDrawn) {
    if (options.wander !== false) roam($, atHome())
    return
  }
  if (isEarly && options.seat !== 'pane') return // the backdrop stands for an app that comes; session.attach looks again
  await $.ui.open({ id: PANE, title: a.name })
}

// Once an app is there, a companion shown too early gets its seat.
async function seatAgain($: any, options: Record<string, unknown>) {
  if (!isEarly || !(await $.session.surfaces()).length) return
  const a = await read($, active)
  if (a) await show($, a, await chosen($, options))
}

// Takes the avatar down. Clearing the theme clears whoever set it, so only when
// it can be ours.
async function leave($: any, was: Active | null, options: Record<string, unknown>) {
  roaming++
  await $.ui.close({ id: PANE })
  if (was && options.seat !== 'pane') await $.theme.clear()
}

const quiet = (m: Mood): Mood => ({ ...m, flash: null }) // a line belongs to the companion that said it

async function turnOn($: any, a: Active, options: Record<string, unknown>) {
  await update($, active, () => a)
  await update($, who, () => a.id, { lasts: 'transcript' })
  await update($, mood, quiet)
  await offerTool($, a)
  await show($, a, options)
}

async function turnOff($: any, options: Record<string, unknown>) {
  const was = await read($, active)
  await update($, active, () => null)
  await update($, who, () => '', { lasts: 'transcript' })
  await update($, mood, quiet)
  await update($, walk, () => REST)
  await leave($, was, options)
}

const isHomeless = (a: Active): boolean => (a.folder ? !a.folder.isThere : a.workspace === true)

// A pick from the menu, one at a time: the avatar changes at once, the model
// hears of it with the next prompt.
let picking: Promise<void> = Promise.resolve()
function pick($: any, id: string, options: Record<string, unknown>): Promise<void> {
  picking = picking.then(async () => {
    const now = await chosen($, options)
    if (id === OFF) return turnOff($, now)
    const a = await load($, await home($, options), id)
    await turnOn($, a, now)
    if (isHomeless(a)) $.ui.toast(`${a.name}'s workspace is missing on this computer. Ask Claude to set its folder.`)
  }).catch(() => {
    $.ui.toast(`The companion "${id}" could not be loaded.`)
    $.ui.invalidate('ui.render') // the menu goes back to the one that is on
  })
  return picking
}

const isPath = (path: string) => /^(\/|[A-Za-z]:[\\/])/.test(path)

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
  const next = out ? setOut(Math.random(), now, await read($, spot)) : goBack(was, now)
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
    if ((a?.id ?? '') !== ((await read($, told)) ?? '')) await tellSwitch($, a)
    else if (a) await resendPersona($, a)
  } finally {
    keeping = false
  }
}

async function tellSwitch($: any, a: Active | null) {
  const text = a
    ? `The user just picked the companion ${a.name} from the menu above the prompt. It takes the place of any companion before it. Answer what they ask in character; no separate greeting.\n\n${personaSection(a, TOOL)}`
    : 'The user turned the companion off from the menu above the prompt. From now on answer as yourself, with no persona. No need to mention it.'
  await $.session.append({ message: { type: 'user', content: [{ type: 'text', text }] } })
  await update($, told, () => a?.id ?? '', { lasts: 'transcript' })
}

async function resendPersona($: any, a: Active) {
  const persona = personaSection(a, TOOL)
  const seen = JSON.stringify(await $.session.messages({ as: 'api' }))
  if (seen.includes(JSON.stringify(persona).slice(1, -1))) return
  const text = `The companion the user turned on is still active, but the conversation no longer holds its persona. Go on in character, without greeting again.\n\n${persona}`
  await $.session.append({ message: { type: 'user', content: [{ type: 'text', text }] } })
}

// The companion a session had when it was closed, from its folder as it is now;
// none if it is gone. The id comes from the transcript's file: checked.
async function comeBack($: any, own: string): Promise<Active | null> {
  const id = await read($, who)
  if (!id || !isSlug(id)) return null
  const a = await load($, own, id).catch(() => null)
  if (a) await update($, active, () => a)
  return a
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
      inputSchema: { type: 'object', properties: { name: { type: 'string', description: 'The companion\'s folder name, or "off"; empty for the person\'s favorite.' } }, required: ['name'] },
    })
    await $.tool.register({
      name: 'app',
      title: 'Companion: app',
      description: 'The local side of the companions app, an artifact holding the person\'s companions and options. Call it only when a companion skill or tool says so. "status": which app this computer uses. "prepare": write the app\'s files and the person\'s companions into the folder `dir`, to publish. "link": remember the app at `url`. "pull": take documents saved from the app at `paths` onto this computer. "workspace": set the folder `dir` as the workspace of the companion in `ids` on this computer, or forget it when `dir` is empty; it needs no app. "corner": put the avatar back in its corner, after clicks on the window moved it.',
      inputSchema: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['status', 'prepare', 'link', 'pull', 'workspace', 'corner'] },
          dir: { type: 'string', description: 'prepare: absolute path of an empty folder. workspace: absolute path of an existing folder.' },
          url: { type: 'string', description: 'link: the artifact\'s claude.ai link.' },
          paths: { type: 'array', items: { type: 'string' }, description: 'pull: absolute paths of the saved files, or of their folder.' },
          ids: { type: 'array', items: { type: 'string' }, description: 'prepare: only these companions of the person. workspace: the one companion.' },
          take: { type: 'array', items: { type: 'string' }, description: 'pull: companions the person wants replaced by the app\'s version.' },
          drop: { type: 'array', items: { type: 'string' }, description: 'pull: companions deleted in the app, to set aside here.' },
        },
        required: ['action'],
      },
    })
    const a = (await read($, active)) ?? (await comeBack($, await home($, options))) // after a reload, or a session opened again
    if ((await read($, told)) === null) { // a new session, or one from before there was a menu
      const id = await read($, who)
      await update($, told, () => id, { lasts: 'transcript' })
    }
    await listChoices($, await home($, options)).catch(() => undefined)
    if (a) {
      await offerTool($, a)
      void show($, a, await chosen($, options)) // a resume brings no theme back
    }
    return next(e)
  })

  // A session opened again starts before its app is there to draw.
  on('session.attach', async ($, e, next) => {
    const joined = await next(e)
    await seatAgain($, options)
    return joined
  }).catch(($, e, next) => next(e))

  // A click on the bare window: the avatar goes there, and stays there from then on.
  on('ui.pointer', async ($, e, next) => {
    if (e.surface === 'desktop' && (await read($, active))) {
      const there = spotAt(e.x, e.y)
      const now = await $.clock.now()
      await update($, spot, () => there)
      await update($, walk, () => land(now))
      await $.fs.write(`${await home($, options)}/spot.json`, `${JSON.stringify(there)}\n`)
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  // The switch. The built-in security plugin passes a mod's skill.prompt and
  // prompt.compose hooks by, so the skill asks the model to call this tool and
  // the persona reaches it as the tool's result.
  on('tool.run', { tool: ACTIVATE }, async ($, e) => {
    const name = String((e as unknown as { name?: string }).name ?? '').trim().toLowerCase()
    if (name === OFF) {
      await turnOff($, await chosen($, options))
      await update($, told, () => '', { lasts: 'transcript' })
      return say('The companion is off: from now on answer as yourself, with no persona. Say so in one line.')
    }
    const own = await home($, options)
    const now = await chosen($, options)
    const id = name || now.favorite
    if (!id) return say('The person has no favorite companion: ask which one they want.')
    if (!isSlug(id)) return { deny: `"${id}" is not a companion name.` }
    const a = await load($, own, id)
    const app = await appLink($, own)
    await turnOn($, a, now)
    await update($, told, () => a.id, { lasts: 'transcript' })
    const missing = isHomeless(a) ? `Then tell them, in one plain line, that your workspace is missing on this computer, and that they can name a folder for it, once. When they do, call ${APP} with action "workspace", that folder as \`dir\` and ["${a.id}"] as \`ids\`.` : ''
    return say([personaSection(a, TOOL), 'The companion is now active. Greet the user in character, in one line.', missing, app ? refreshNote(app, APP) : ''].filter(Boolean).join('\n\n'))
  }).catch((_, e) => ({ deny: `The companion "${(e as unknown as { name?: string }).name}" could not be loaded: is its folder there, with companion.json, persona.md and poses/idle.svg? If the person made it on another computer, the companion-app skill brings it here.` }))

  on('tool.run', { tool: APP }, async ($, e) => {
    const { action, dir = '', url = '', paths = [], ids = [], take = [], drop = [] } = e as unknown as { action: string; dir?: string; url?: string; paths?: string[]; ids?: string[]; take?: string[]; drop?: string[] }
    const own = await home($, options)
    const app = await appLink($, own)
    if (action === 'status') return say(app ? `This computer uses the companions app ${app.url}.` : 'This computer knows no companions app.')
    if (action === 'prepare') return isPath(dir) ? say(await prepareApp($, own, dir, ids)) : { deny: '`dir` must be an absolute path.' }
    if (action === 'link') {
      if (!isAppUrl(url)) return { deny: `"${url}" is not the link of an artifact on claude.ai.` }
      await $.fs.write(`${own}/app.json`, `${JSON.stringify({ url, synced: app?.url === url ? app.synced : {} }, null, 2)}\n`)
      return say(`This computer now uses the companions app ${url}.`)
    }
    if (action === 'corner') {
      await update($, spot, () => null)
      await update($, walk, () => REST)
      await $.fs.write(`${own}/spot.json`, 'null\n')
      return say('The avatar is back in its corner.')
    }
    if (action === 'workspace') {
      const [id = ''] = ids
      if (ids.length !== 1 || !isSlug(id)) return { deny: '`ids` must name one companion.' }
      if (dir && !isPath(dir)) return { deny: '`dir` must be an absolute path.' }
      if (dir && !(await isFolder($, dir))) return { deny: `There is no folder ${dir}. Ask the user whether to create it, then set it.` }
      const done = await setFolder($, own, id, dir)
      const was = await read($, active)
      const a = was && [id, currentId(id)].includes(was.id) ? await load($, own, was.id) : null
      if (!a) return say(done)
      await update($, active, () => a)
      return say(`${done}\n\n${workspaceNote(a)}`)
    }
    if (action !== 'pull') return { deny: `No action "${action}".` }
    if (!app) return { deny: 'This computer knows no companions app: link it first.' }
    if (!paths.length || !paths.every(isPath)) return { deny: '`paths` must be absolute paths of what was saved from the app.' }
    const before = await chosen($, options)
    const news = await pullApp($, own, app, paths, take, drop)
    const was = await read($, active)
    const report = news.length ? news.join('\n') : 'Everything was already the same.'
    if (!was) return say(report)
    const now = await chosen($, options)
    if (now.seat !== before.seat || now.wander !== before.wander) {
      await leave($, was, before)
      await update($, walk, () => REST)
      await show($, was, now)
    }
    const a = await load($, own, was.id).catch(() => was)
    if (JSON.stringify(a) === JSON.stringify(was)) return say(report)
    await update($, active, () => a)
    await offerTool($, a)
    return say(`${report}\n\nThe active companion changed. From now on this is who you are:\n\n${personaSection(a, TOOL)}`)
  }).catch((_, e) => ({ deny: `The companions app: "${(e as unknown as { action?: string }).action}" could not be done. Are the paths right?` }))

  // Looked at before each prompt, so the turn it opens has the persona, and at
  // each tool call, for a compaction inside a turn. The security plugin passes a
  // mod's session.compact and classic.SessionStart hooks by, and what turn.start
  // appends waits for the turn after.
  on('prompt.submit', async ($, e, next) => {
    await seatAgain($, options) // a terminal joins without saying so
    await keepPersona($)
    return next(e)
  }).catch(($, e, next) => next(e))

  on('session.state', async ($, e, next) => {
    const state: Mood['state'] = e.status === 'busy' ? 'working' : e.status
    await update($, mood, m => (m.state === state ? m : { ...m, state })) // also with none on: one picked mid-turn starts right
    if (state !== 'idle' && (await read($, active))) await comeHome($)
    if (state === 'idle') await listChoices($, await home($, options)) // a turn may have made a companion, or brought one here
    return next(e)
  }).catch(($, e, next) => next(e))

  // The menu, above the message box.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const choices = await read($, roster)
    if (e.props.hasSurvey || e.props.view.agentId !== undefined || !choices.length) return next(e)
    const a = await read($, active)
    const { Box, Select } = $.ui.resolve(e)
    const listed = !a || choices.some(c => c.id === a.id) ? choices : [...choices, toChoice(a.id, a)] // its folder may be gone
    return (
      <Box>
        <Select
          key="companion"
          label="Companion"
          options={[{ value: OFF, label: 'Off' }, ...listed.map(c => ({ value: c.id, label: c.label }))]}
          value={a?.id ?? OFF}
          onSelect={id => pick($, id, options)}
        />
      </Box>
    )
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
    return <els.Svg source={backdropScene(a.svgs[pose]!, line, await read($, walk), now, e.surface === 'desktop' ? await read($, spot) : null)} alt={`${a.name}: ${pose}`} />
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
