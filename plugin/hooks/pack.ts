import type { Active, Choice, Mood } from '../types'

export const STATE_POSES = ['idle', 'working', 'waiting', 'error'] as const

// A companion's name is also a folder name, so it is held to a slug before
// it reaches the file system.
export function isSlug(name: string): boolean {
  return /^[a-z0-9][a-z0-9-]*$/.test(name)
}

// Shipped companions that were renamed: the old name still activates them.
const RENAMED: Record<string, string> = { gufo: 'hoot', puntiglio: 'quibble' }
export const currentId = (id: string): string => (Object.hasOwn(RENAMED, id) ? RENAMED[id]! : id)

// How the menu lists a companion: its name, and its job when the role opens with
// a short one ("Planner: a calm owl...").
export function toChoice(id: string, meta: { name?: unknown; role?: unknown }): Choice {
  const name = String(meta.name ?? '').trim() || id
  const [job = '', ...rest] = String(meta.role ?? '').split(':')
  return { id, label: rest.length && job.trim() && job.length <= 28 ? `${name} · ${job.trim()}` : name }
}

// What the pane draws now: a live flash wins, else the state pose; a pose the
// pack does not draw falls back to idle.
export function currentPose(mood: Mood, svgs: Record<string, string>, now: number): { pose: string; line: string } {
  const flash = mood.flash && mood.flash.until > now ? mood.flash : null
  const wanted = flash?.pose ?? mood.state
  return { pose: wanted in svgs ? wanted : 'idle', line: flash?.line ?? '' }
}

// What the companion knows of its workspace. How it uses it is for the person to
// say, in the personality.
export function workspaceNote({ workspace, folder }: Pick<Active, 'workspace' | 'folder'>): string {
  if (folder?.isThere) return `Your workspace is the folder ${folder.path}, on this computer. A file named above without a full path is in it. Use the folder as your personality says: if it has you read something at the start, read it before you greet. If it says nothing about the folder, only know that it is there.`
  if (folder) return `Your workspace should be the folder ${folder.path}, but it is not there now. Go on without it, and never guess what its files say.`
  return workspace ? 'You count on a workspace, a folder of your own, but none is set on this computer. Go on without it, and never guess what its files say.' : ''
}

// `isSure`: the session has the tool. Not every agent in caretaker does.
export function personaSection(a: Active, tool: string, isSure = true): string {
  const poses = Object.entries(a.poses).filter(([pose]) => pose in a.svgs)
  return [
    `# Companion: ${a.name}`,
    `For this whole session you are ${a.name}. Role: ${a.role}.`,
    a.persona.trim(),
    workspaceNote(a),
    'Your avatar is drawn in the window. It shows by itself when you are working, waiting on the user, idle, or hit an error: never set those.',
    poses.length
      ? `${isSure ? `Call the ${tool} tool` : `If you have the ${tool} tool, use it`} for an expressive moment, with a short line in your voice if you like. Poses:\n${poses.map(([pose, when]) => `- ${pose}: ${when}`).join('\n')}`
      : '',
  ].filter(Boolean).join('\n\n')
}
