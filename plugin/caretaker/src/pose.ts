import type { Active, Flash } from '../../types'

export const FLASH_MS = 8000 // as in Claude Code
const LONGEST_LINE = 80

// What a call of the agent's pose tool shows, or null for nothing: caretaker
// passes on whatever the agent wrote.
export function toFlash(args: unknown, pack: Pick<Active, 'svgs'> | null, now: number): Flash | null {
  const { pose, line } = (args ?? {}) as { pose?: unknown; line?: unknown }
  if (!pack || typeof pose !== 'string' || !Object.hasOwn(pack.svgs, pose)) return null
  return { pose, line: typeof line === 'string' ? line.slice(0, LONGEST_LINE) : '', until: now + FLASH_MS }
}
