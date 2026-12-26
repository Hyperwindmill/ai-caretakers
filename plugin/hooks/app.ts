import type { AppLink, Pack, Settings } from '../types'
import { isSlug } from './pack'

// What the companions app keeps, as documents, and what goes to this computer.
// Pure: register.tsx does the reading and writing.
const LONGEST_SVG = 131072

const isText = (v: unknown): v is string => typeof v === 'string'
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

// A document as the app holds it, or why it cannot be a companion. Names of
// poses become file names, so they are held to a slug as well.
export function toPack(id: string, doc: unknown): Pack | string {
  if (!isSlug(id)) return 'its id is not a slug'
  if (!isRecord(doc) || !isRecord(doc.svgs)) return 'it has no drawings'
  const { name, role, persona } = doc
  if (!isText(name) || !isText(role) || !isText(persona) || !name.trim() || !persona.trim()) return 'its name, role or personality is missing'
  const svgs: Record<string, string> = {}
  for (const [pose, svg] of Object.entries(doc.svgs)) {
    if (!isSlug(pose) || !isText(svg) || svg.length >= LONGEST_SVG || !svg.includes('<svg') || /<script/i.test(svg)) return `the drawing "${pose}" cannot be used`
    svgs[pose] = svg
  }
  if (!svgs.idle) return 'it has no idle drawing'
  const poses: Record<string, string> = {}
  for (const [pose, when] of Object.entries(isRecord(doc.poses) ? doc.poses : {})) if (isText(when) && pose in svgs) poses[pose] = when
  return { name, role, persona, poses, svgs, ...(doc.workspace === true ? { workspace: true } : {}) }
}

export function toSettings(doc: unknown): Settings {
  const s = isRecord(doc) ? doc : {}
  return {
    ...(s.seat === 'backdrop' || s.seat === 'pane' ? { seat: s.seat } : {}),
    ...(typeof s.wander === 'boolean' ? { wander: s.wander } : {}),
    ...(isText(s.favorite) && isSlug(s.favorite) ? { favorite: s.favorite } : {}),
  }
}

// The documents in a file saved from the app. The Artifact tools save one
// document a file, named after its id; the artifacts connector saves a page of
// a collection, a document a line or in a list, each with its id and data.
export function docsIn(path: string, text: string): { id: string; data: Record<string, unknown> }[] {
  const parse = (t: string): unknown => { try { return JSON.parse(t) } catch { return undefined } }
  const whole = parse(text)
  const found = whole !== undefined ? [whole] : text.split('\n').map(parse)
  const out: { id: string; data: Record<string, unknown> }[] = []
  const take = (v: unknown): void => {
    if (Array.isArray(v)) return v.forEach(take)
    if (!isRecord(v)) return
    if (isText(v.id) && isRecord(v.data)) out.push({ id: v.id, data: v.data })
    else if (Array.isArray(v.documents)) v.documents.forEach(take)
    else if (Array.isArray(v.docs)) v.docs.forEach(take)
    else if (whole !== undefined && v === whole) out.push({ id: path.split(/[\\/]/).pop()!.replace(/\.json$/, ''), data: isRecord(v.data) ? v.data : v })
  }
  found.forEach(take)
  return out
}

// Says whether a pack changed, whatever order its parts come in (FNV-1a).
export function mark(p: Pack): string {
  const sorted = (r: Record<string, string>) => Object.entries(r).sort(([a], [b]) => (a < b ? -1 : 1))
  let h = 0x811c9dc5
  // the workspace counts only when set, so marks made before there was one still hold
  const parts = [p.name, p.role, p.persona.trim(), sorted(p.poses), sorted(p.svgs).map(([k, v]) => [k, v.trim()]), ...(p.workspace ? ['workspace'] : [])]
  for (const c of JSON.stringify(parts)) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193)
  return (h >>> 0).toString(36)
}

// What to do with a companion the app holds: `here` is this computer's copy, and
// `last` the mark it had when the two were last the same.
export function verdict(incoming: Pack, here: Pack | null, last: string | undefined): 'same' | 'take' | 'newer here' | 'both changed' {
  if (!here) return 'take'
  const [there, now] = [mark(incoming), mark(here)]
  if (there === now) return 'same'
  if (now === last) return 'take'
  return there === last ? 'newer here' : 'both changed'
}

// The app's address, as its tools want it: the link of an artifact on claude.ai.
export function isAppUrl(url: string): boolean {
  return /^https:\/\/claude\.ai\/(code\/)?artifact\/[A-Za-z0-9-]+$/.test(url)
}

export function refreshNote(app: AppLink, tool: string): string {
  return [
    `This person keeps their companions and options in their companions app, ${app.url}. Before you greet, bring this computer up to date:`,
    '1. Save its two collections, `settings` and `companions`, to files, without printing them: the ArtifactData tool\'s `list` with `out_dir` (a folder in your scratchpad), or the artifacts connector\'s `db_list` with `as_file`. Load the tool first if it is deferred.',
    `2. Call ${tool} with action "pull" and those files or that folder as \`paths\`, and do what it answers.`,
    'If neither tool is there, or a step fails, go on with what is on this computer and say, in a few words, that the latest changes made in the app may be missing.',
  ].join('\n')
}
