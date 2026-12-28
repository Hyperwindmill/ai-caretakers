import { caretaker } from '@caretaker/ui'

import type { Active, Choice, Settings } from '../../types'
import { toSettings } from '../../hooks/app'
import { STATE_POSES, isSlug, toChoice } from '../../hooks/pack'
import { parseMeta, posesOf } from './meta'

// The companions as caretaker's pages reach them: the plugin's own by address,
// the person's through caretaker, from the folder Claude Code uses.
export const HOME = '~/.claude/companions'

export type Listed = Choice & { isOwn: boolean; role: string }

type Read = (file: string) => Promise<string | null>

export function reader(id: string, isOwn: boolean): Read {
  if (isOwn) return async file => (await caretaker.files.read(`${HOME}/${id}/${file}`))?.content ?? null
  return async file => {
    const answer = await fetch(new URL(`../companions/${id}/${file}`, import.meta.url))
    return answer.ok ? answer.text() : null
  }
}

async function listIn(ids: string[], isOwn: boolean): Promise<Listed[]> {
  const found = await Promise.all(ids.map(async (id): Promise<Listed | null> => {
    const meta = parseMeta(await reader(id, isOwn)('companion.json').catch(() => null))
    return meta && { ...toChoice(id, meta), isOwn, role: String(meta.role ?? '') }
  }))
  return found.filter(c => c !== null)
}

export const listShipped = () => listIn(SHIPPED, false)

export async function listOwn(): Promise<Listed[]> {
  const inside = await caretaker.files.list(HOME)
  return listIn(inside.filter(f => f.kind === 'folder' && isSlug(f.name) && f.name !== 'off').map(f => f.name), true)
}

// The shipped ones, then the person's own; one of theirs under a shipped name
// takes its place.
export function merge(shipped: Listed[], own: Listed[]): Listed[] {
  return [...new Map([...shipped, ...own].map(c => [c.id, c])).values()]
}

export async function readDrawings(read: Read, poses: string[]): Promise<Record<string, string>> {
  const names = [...new Set([...STATE_POSES, ...poses])]
  const drawn = await Promise.all(names.map(async pose => [pose, await read(`poses/${pose}.svg`)] as const))
  return Object.fromEntries(drawn.filter((d): d is [string, string] => d[1] !== null))
}

// The workspace is left out: it is for sessions without caretaker, whose agents
// have a folder of their own.
export async function readPack(id: string, isOwn: boolean): Promise<Active> {
  const read = reader(id, isOwn)
  const [text, persona] = await Promise.all([read('companion.json'), read('persona.md')])
  const meta = parseMeta(text)
  if (!meta || persona === null) throw new Error(`${id} cannot be read`)
  const poses = posesOf(meta)
  const svgs = await readDrawings(read, Object.keys(poses))
  if (!svgs.idle) throw new Error(`${id} has no idle drawing`)
  return { id, name: String(meta.name ?? '').trim() || id, role: String(meta.role ?? ''), persona, poses, svgs }
}

// The options set in the companions app, where the person uses one.
export async function readSettings(): Promise<Settings> {
  return toSettings(parseMeta((await caretaker.files.read(`${HOME}/settings.json`))?.content ?? null))
}

export const picture = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
