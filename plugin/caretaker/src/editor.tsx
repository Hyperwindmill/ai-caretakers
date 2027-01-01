import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { caretaker, useFilesVersion } from '@caretaker/ui'

import { type Disk, type Work, PERSONA, edit, fieldsOf, isDirty, look, missing, poseField, reload, start, toDisk, toFiles, valueOf, wrote } from './edit'
import { posesOf } from './meta'
import { HOME, type Listed, listOwn, listShipped, picture, readDrawings, reader } from './packs'

const STATES: Record<string, string> = { idle: 'at rest', working: 'working', waiting: 'waiting for you', error: 'something failed' }
const GONE = 'The files of this companion are gone, or cannot be read. What you typed is still here.'
const keyOf = (c: Listed) => `${c.isOwn ? 'own' : 'shipped'}/${c.id}`

const CSS = `
.companions{color-scheme:dark;box-sizing:border-box;max-width:1080px;margin:0 auto;padding:24px clamp(14px,3vw,32px) 48px;font-size:14px;line-height:1.5}
:root[data-theme=light] .companions{color-scheme:light}
.companions *{box-sizing:border-box;min-width:0}
.companions h1{font-size:22px;line-height:1.2;margin:0 0 4px}
.companions .back+h1{margin-bottom:16px}
.companions h2{font-size:15px;margin:28px 0 10px}
.companions p{margin:0}
.companions .muted{color:var(--caretaker-muted)}
.companions code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.92em;color:var(--caretaker-accent);overflow-wrap:anywhere}
.companions :focus-visible{outline:2px solid var(--caretaker-accent);outline-offset:2px}
.companions button{font:inherit;color:inherit;cursor:pointer}
.companions .cards{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,160px),1fr));gap:14px}
.companions .card{width:100%;height:100%;padding:12px;text-align:start;display:flex;flex-direction:column;gap:2px;background:var(--caretaker-surface);border:1px solid var(--caretaker-border);border-radius:12px}
.companions .card:hover{border-color:var(--caretaker-accent)}
.companions .card img{width:100%;max-width:120px;aspect-ratio:1;align-self:center;margin-bottom:6px}
.companions .card small{font-size:12px;color:var(--caretaker-muted)}
.companions .unsaved{color:var(--caretaker-accent)}
.companions .back{background:none;border:0;padding:6px 0;margin-bottom:8px;color:var(--caretaker-accent)}
.companions .open{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:28px;align-items:start}
.companions .stage{background:var(--caretaker-surface);border:1px solid var(--caretaker-border);border-radius:12px;padding:14px;text-align:center}
.companions .stage img{width:100%;max-width:240px;aspect-ratio:1}
.companions .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.companions .act{background:var(--caretaker-surface);border:1px solid var(--caretaker-border);border-radius:8px;padding:6px 12px;min-height:34px}
.companions .act:hover:enabled,.companions .act[aria-pressed=true]{border-color:var(--caretaker-accent)}
.companions .act.main{background:var(--caretaker-button);border-color:transparent;color:#fff;font-weight:600}
.companions .act:disabled{opacity:.5;cursor:default}
.companions .fields{display:grid;gap:16px}
.companions .field{display:grid;gap:5px}
.companions .field label{font-weight:600}
.companions input,.companions textarea{font:inherit;color:inherit;width:100%;padding:8px 10px;background:var(--caretaker-surface);border:1px solid var(--caretaker-border);border-radius:8px}
.companions textarea{resize:vertical}
.companions [readonly]{background:none}
.companions .notice{border:1px solid var(--caretaker-accent);border-radius:8px;padding:10px 12px;display:grid;gap:8px}
.companions .theirs{white-space:pre-wrap;overflow-wrap:anywhere;max-height:180px;overflow:auto;margin:0;padding:8px 10px;border-inline-start:2px solid var(--caretaker-accent);font:inherit}
.companions .bad{color:var(--caretaker-danger)}
@media (max-width:680px){.companions .open{grid-template-columns:minmax(0,1fr)}.companions .stage img{max-width:150px}}
`

async function readDisk(c: Listed): Promise<Disk | null> {
  if (c.isOwn) {
    const [meta, persona] = await Promise.all(['companion.json', 'persona.md'].map(file => caretaker.files.read(`${HOME}/${c.id}/${file}`)))
    return toDisk(meta!, persona!)
  }
  const read = reader(c.id, false)
  const [meta, persona] = await Promise.all([read('companion.json'), read('persona.md')])
  return toDisk(meta === null ? null : { content: meta, version: '' }, persona === null ? null : { content: persona, version: '' })
}

function Card({ c, files, isUnsaved, onOpen }: { c: Listed; files: number; isUnsaved: boolean; onOpen: () => void }) {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    let isOld = false
    reader(c.id, c.isOwn)('poses/idle.svg').then(found => isOld || setSvg(found ?? ''), () => undefined)
    return () => { isOld = true }
  }, [c.id, c.isOwn, files])
  return (
    <li>
      <button type="button" className="card" onClick={onOpen}>
        {svg ? <img src={picture(svg)} alt="" /> : null}
        <strong>{c.label}</strong>
        <small>{c.role}</small>
        {isUnsaved ? <small className="unsaved">Not saved yet</small> : null}
      </button>
    </li>
  )
}

function Look({ name, poses, svgs }: { name: string; poses: Record<string, string>; svgs: Record<string, string> }) {
  const [asked, setPose] = useState('idle')
  const pose = asked in svgs ? asked : 'idle'
  return (
    <div className="stage">
      {svgs[pose] ? <img src={picture(svgs[pose])} alt={`${name}: ${pose}`} /> : <p className="muted">No drawing.</p>}
      <div className="row" style={{ justifyContent: 'center', margin: '10px 0' }}>
        {Object.keys(svgs).map(p => <button key={p} type="button" className="act" aria-pressed={p === pose} onClick={() => setPose(p)}>{p}</button>)}
      </div>
      <p className="muted">{STATES[pose] ? `Shown by itself: ${STATES[pose]}.` : `Shown when ${poses[pose] || 'the agent likes'}.`}</p>
    </div>
  )
}

function Field({ label, field, rows, work, onWork }: { label: string; field: string; rows?: number; work: Work; onWork: ((next: (w: Work) => Work) => void) | null }) {
  const id = useId()
  const props = {
    id,
    value: valueOf(work, field),
    readOnly: !onWork,
    onChange: (e: { target: { value: string } }) => onWork?.(w => edit(w, field, e.target.value)),
  }
  const theirs = fieldsOf(work.disk)[field] ?? ''
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {rows ? <textarea rows={rows} {...props} /> : <input autoComplete="off" {...props} />}
      {onWork && work.clash.includes(field) ? (
        <div className="notice">
          <p>This changed in the file too. Above is your text; the file says:</p>
          <pre className="theirs">{theirs}</pre>
          <div className="row"><button type="button" className="act" onClick={() => onWork(w => edit(w, field, theirs))}>Use the file’s</button></div>
        </div>
      ) : null}
    </div>
  )
}

function Detail({ c, work, files, onWork }: { c: Listed; work: Work | undefined; files: number; onWork: (next: (w: Work | undefined) => Work | undefined) => void }) {
  const [svgs, setSvgs] = useState<Record<string, string>>({})
  const [note, setNote] = useState<{ text: string; isBad?: boolean } | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  // A look at the files that a save overlaps says nothing: it may see half of it.
  const saves = useRef(0)
  const change = useCallback((next: (w: Work) => Work) => { setNote(null); onWork(w => w && next(w)) }, [onWork])

  useEffect(() => {
    let isOld = false
    const round = saves.current
    const read = async () => {
      const disk = await readDisk(c)
      if (isOld || round !== saves.current) return
      if (!disk) return setNote({ text: GONE, isBad: true })
      setNote(was => (was?.text === GONE ? null : was))
      onWork(w => (w ? look(w, disk) : start(disk)))
      const drawn = await readDrawings(reader(c.id, c.isOwn), Object.keys(posesOf(disk.meta)))
      if (!isOld) setSvgs(was => (JSON.stringify(was) === JSON.stringify(drawn) ? was : drawn))
    }
    read().catch((e: Error) => isOld || setNote({ text: `Could not be read: ${e.message}`, isBad: true }))
    return () => { isOld = true }
  }, [c.id, c.isOwn, files, onWork])

  if (!work) return <p className={note ? 'bad' : 'muted'} role="status">{note ? 'This companion cannot be read: its companion.json or its persona.md is missing or broken.' : 'Loading…'}</p>

  const takeFiles = async () => {
    try {
      const disk = await readDisk(c)
      if (!disk) return setNote({ text: GONE, isBad: true })
      setNote(null)
      onWork(w => w && reload(w, disk))
    } catch (e) {
      setNote({ text: `Could not be read: ${(e as Error).message}`, isBad: true })
    }
  }

  const save = async () => {
    const lack = missing(work)
    if (lack) return setNote({ text: lack, isBad: true })
    const { persona, meta } = toFiles(work)
    saves.current += 1
    setIsSaving(true)
    setNote({ text: 'Saving…' })
    try {
      // Both are looked at before either is written, so that a change made
      // elsewhere stops the whole save; `write` checks again.
      const now = await readDisk(c)
      if (!now || now.metaVersion !== work.disk.metaVersion || now.personaVersion !== work.disk.personaVersion) throw Object.assign(new Error('changed'), { code: 'changed' })
      if (persona !== undefined) {
        const { version } = await caretaker.files.write(`${HOME}/${c.id}/persona.md`, persona, { version: work.disk.personaVersion })
        onWork(w => w && wrote(w, work.draft, { persona }, version))
      }
      if (meta !== undefined) {
        const { version } = await caretaker.files.write(`${HOME}/${c.id}/companion.json`, meta, { version: work.disk.metaVersion })
        onWork(w => w && wrote(w, work.draft, { meta }, version))
      }
      setNote({ text: 'Saved. Claude Code uses it too, from the next time you turn it on there.' })
    } catch (e) {
      const { code, message } = e as Error & { code?: string }
      if (code === 'changed') {
        setNote(null)
        onWork(w => w && { ...w, isStale: true })
      } else setNote({ text: `Not saved: ${message}`, isBad: true })
    } finally {
      saves.current += 1
      setIsSaving(false)
    }
  }

  const poses = posesOf(work.disk.meta)
  const onField = c.isOwn ? change : null
  return (
    <div className="open">
      <Look name={valueOf(work, 'name')} poses={poses} svgs={svgs} />
      <div className="fields">
        <p className="muted">{c.isOwn ? <>Yours, in <code>{HOME}/{c.id}</code>.</> : 'Comes with the plugin: you can read it here, not change it.'}</p>
        <Field label="Name" field="name" work={work} onWork={onField} />
        <Field label="Role" field="role" work={work} onWork={onField} />
        <Field label="Personality" field={PERSONA} rows={16} work={work} onWork={onField} />
        {Object.keys(poses).map(pose => <Field key={pose} label={`Pose “${pose}”: when to use it`} field={poseField(pose)} rows={2} work={work} onWork={onField} />)}
        {c.isOwn && work.isStale ? (
          <div className="notice" role="alert">
            <p>The files of this companion changed outside this page, so nothing was saved over them. Reload to take in what changed: what you typed stays.</p>
            <div className="row"><button type="button" className="act" onClick={() => void takeFiles()}>Reload</button></div>
          </div>
        ) : null}
        {c.isOwn ? (
          <div className="row">
            <button type="button" className="act main" disabled={isSaving || work.isStale || !isDirty(work)} onClick={() => void save()}>Save</button>
            {isDirty(work) ? <button type="button" className="act" disabled={isSaving} onClick={() => change(w => ({ ...w, draft: {}, clash: [] }))}>Undo my changes</button> : null}
            <span role="status" className={note?.isBad ? 'bad' : 'muted'}>{note?.text ?? (isDirty(work) ? 'Not saved yet. Leaving this page for the chat loses it.' : '')}</span>
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default function Editor() {
  const files = useFilesVersion()
  const [shipped, setShipped] = useState<Listed[]>([])
  const [own, setOwn] = useState<Listed[] | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<Listed | null>(null)
  const [works, setWorks] = useState<Record<string, Work | undefined>>({}) // kept here, so going back to the list loses nothing

  useEffect(() => { void listShipped().then(setShipped) }, [])
  useEffect(() => {
    let isOld = false
    listOwn().then(
      found => { if (!isOld) { setOwn(found); setError('') } },
      (e: Error) => { if (!isOld) setError(`Your companions could not be read: ${e.message}`) },
    )
    return () => { isOld = true }
  }, [files])

  const key = open ? keyOf(open) : ''
  const onWork = useCallback((next: (w: Work | undefined) => Work | undefined) => setWorks(all => ({ ...all, [key]: next(all[key]) })), [key])
  const cards = (list: Listed[]) => (
    <ul className="cards">
      {list.map(c => {
        const work = works[keyOf(c)]
        return <Card key={keyOf(c)} c={c} files={files} isUnsaved={!!work && isDirty(work)} onOpen={() => setOpen(c)} />
      })}
    </ul>
  )

  return (
    <main className="companions">
      <style>{CSS}</style>
      {open ? (
        <>
          <button type="button" className="back" onClick={() => setOpen(null)}>‹ All companions</button>
          <h1>{works[key] ? valueOf(works[key], 'name') || open.id : open.label}</h1>
          <Detail key={key} c={open} work={works[key]} files={files} onWork={onWork} />
        </>
      ) : (
        <>
          <h1>Companions</h1>
          <p className="muted">Choose who is with you from the Companion menu, in the panel beside the chat.</p>
          <h2>Yours</h2>
          {error ? <p className="bad" role="alert">{error}</p> : null}
          {own?.length ? cards(own) : own ? <p className="muted">None yet. Ask an agent that has this plugin to make one with its <code>companion-create</code> skill: it will show up here.</p> : null}
          <h2>With the plugin</h2>
          {cards(shipped)}
        </>
      )}
    </main>
  )
}
