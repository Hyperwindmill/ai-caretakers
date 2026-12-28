import { parseMeta, posesOf } from './meta'

// A companion of the person's under edit. Pure: editor.tsx reads and writes.
// `disk` is what was last read or written, `draft` only the fields the person
// changed, so that a change made elsewhere to the others can come in.
export type Disk = { meta: Record<string, unknown>; metaVersion: string; persona: string; personaVersion: string }
export type Work = {
  disk: Disk
  draft: Record<string, string>
  clash: string[] // fields changed here and, since, in the file too
  isStale: boolean // the files are no longer the ones in `disk`
}

export const PERSONA = 'persona'
const POSE = 'pose:'
export const poseField = (pose: string) => POSE + pose

export function toDisk(meta: { content: string; version: string } | null, persona: { content: string; version: string } | null): Disk | null {
  const parsed = parseMeta(meta?.content ?? null)
  return parsed && meta && persona && { meta: parsed, metaVersion: meta.version, persona: persona.content, personaVersion: persona.version }
}

export function fieldsOf(disk: Disk): Record<string, string> {
  return {
    name: String(disk.meta.name ?? ''),
    role: String(disk.meta.role ?? ''),
    [PERSONA]: disk.persona.replace(/\r\n?/g, '\n'), // as a text box gives it back
    ...Object.fromEntries(Object.entries(posesOf(disk.meta)).map(([pose, when]) => [poseField(pose), when])),
  }
}

export const start = (disk: Disk): Work => ({ disk, draft: {}, clash: [], isStale: false })
export const isDirty = (work: Work) => Object.keys(work.draft).length > 0
export const valueOf = (work: Work, field: string) => work.draft[field] ?? fieldsOf(work.disk)[field] ?? ''

export function edit(work: Work, field: string, value: string): Work {
  const { [field]: _, ...rest } = work.draft
  const isSame = value === fieldsOf(work.disk)[field]
  return { ...work, draft: isSame ? rest : { ...rest, [field]: value }, clash: isSame ? work.clash.filter(f => f !== field) : work.clash }
}

const sameFiles = (a: Disk, b: Disk) => a.metaVersion === b.metaVersion && a.personaVersion === b.personaVersion

// The files were looked at again. With nothing typed they are simply taken;
// else the person is told, and decides when.
export function look(work: Work, disk: Disk): Work {
  if (sameFiles(work.disk, disk)) return work.isStale ? { ...work, isStale: false } : work
  return isDirty(work) ? { ...work, isStale: true } : start(disk)
}

// Takes the files as they are now under what the person typed. Where both
// changed the same field the person's text stays, and the field is named.
export function reload(work: Work, disk: Disk): Work {
  const [was, now] = [fieldsOf(work.disk), fieldsOf(disk)]
  const draft = Object.fromEntries(Object.entries(work.draft).filter(([field, value]) => field in now && value !== now[field]))
  const clash = Object.keys(draft).filter(field => work.clash.includes(field) || was[field] !== now[field])
  return { disk, draft, clash, isStale: false }
}

// What to write, a file only when something in it changed. What the editor does
// not show in companion.json stays as it was.
export function toFiles(work: Work): { persona?: string; meta?: string } {
  const has = (field: string) => field in work.draft
  const text = (field: string) => valueOf(work, field).trim()
  const poses = Object.fromEntries(Object.keys(work.draft).filter(f => f.startsWith(POSE)).map(f => [f.slice(POSE.length), text(f)]))
  const isMeta = Object.keys(work.draft).some(field => field !== PERSONA)
  const meta = { ...work.disk.meta, name: text('name'), role: text('role'), ...(Object.keys(poses).length ? { poses: { ...(work.disk.meta.poses as object), ...poses } } : {}) }
  return {
    ...(has(PERSONA) ? { persona: `${text(PERSONA)}\n` } : {}),
    ...(isMeta ? { meta: `${JSON.stringify(meta, null, 2)}\n` } : {}),
  }
}

// One file was written: `sent` is the draft it was made from, and what was typed
// since stays a draft.
export function wrote(work: Work, sent: Record<string, string>, file: { persona: string } | { meta: string }, version: string): Work {
  const isPersona = 'persona' in file
  const disk = isPersona
    ? { ...work.disk, persona: file.persona, personaVersion: version }
    : { ...work.disk, meta: parseMeta(file.meta)!, metaVersion: version }
  const isDone = (field: string) => (field === PERSONA) === isPersona && work.draft[field] === sent[field]
  return {
    ...work,
    disk,
    draft: Object.fromEntries(Object.entries(work.draft).filter(([field]) => !isDone(field))),
    clash: work.clash.filter(field => !isDone(field)),
  }
}

export function missing(work: Work): string | null {
  const empty = Object.keys(fieldsOf(work.disk)).filter(field => field in work.draft && !valueOf(work, field).trim())
  if (!empty.length) return null
  return empty.some(f => f.startsWith(POSE)) ? 'Say when each pose is used.' : 'Name, role and personality are all needed.'
}
