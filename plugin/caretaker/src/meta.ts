import { isSlug } from '../../hooks/pack'

// What a companion.json holds, whoever wrote it.
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export function parseMeta(text: string | null): Record<string, unknown> | null {
  try {
    const meta: unknown = JSON.parse(text ?? '')
    return isRecord(meta) ? meta : null
  } catch {
    return null
  }
}

// The expressive poses. Their names are file names too, so they are held to a slug.
export function posesOf(meta: Record<string, unknown>): Record<string, string> {
  const poses = isRecord(meta.poses) ? Object.entries(meta.poses) : []
  return Object.fromEntries(poses.filter((p): p is [string, string] => isSlug(p[0]) && typeof p[1] === 'string'))
}
