import type { Active, Mood } from '../types'

export const STATE_POSES = ['idle', 'working', 'waiting', 'error'] as const

// A companion's name is also a folder name, so it is held to a slug before
// it reaches the file system.
export function isSlug(name: string): boolean {
  return /^[a-z0-9][a-z0-9-]*$/.test(name)
}

// Shipped companions that were renamed: the old name still activates them.
const RENAMED: Record<string, string> = { gufo: 'hoot', puntiglio: 'quibble' }
export const currentId = (id: string): string => (Object.hasOwn(RENAMED, id) ? RENAMED[id]! : id)

// What the pane draws now: a live flash wins, else the state pose; a pose the
// pack does not draw falls back to idle.
export function currentPose(mood: Mood, svgs: Record<string, string>, now: number): { pose: string; line: string } {
  const flash = mood.flash && mood.flash.until > now ? mood.flash : null
  const wanted = flash?.pose ?? mood.state
  return { pose: wanted in svgs ? wanted : 'idle', line: flash?.line ?? '' }
}

export function personaSection(a: Active, tool: string): string {
  const poses = Object.entries(a.poses).filter(([pose]) => pose in a.svgs)
  return [
    `# Companion: ${a.name}`,
    `For this whole session you are ${a.name}. Role: ${a.role}.`,
    a.persona.trim(),
    'Your avatar is drawn in the window. It shows by itself when you are working, waiting on the user, idle, or hit an error: never set those.',
    poses.length
      ? `Call the ${tool} tool for an expressive moment, with a short line in your voice if you like. Poses:\n${poses.map(([pose, when]) => `- ${pose}: ${when}`).join('\n')}`
      : '',
  ].filter(Boolean).join('\n\n')
}
