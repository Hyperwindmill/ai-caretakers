import { useEffect, useMemo, useRef, useState } from 'react'
import { caretaker, useChoice, useFilesVersion, useSession, useToolCall } from '@caretaker/ui'

import type { Active, Flash, Walk } from '../../types'
import { currentPose, personaSection } from '../../hooks/pack'
import { backdropScene } from '../../hooks/scene'
import { REST, goBack, hurryHome, isHome, setOut } from '../../hooks/wander'
import { type Listed, listOwn, listShipped, merge, picture, readPack, readSettings } from './packs'

const MENU = 'companion'
const OFF = 'off'
const FLASH_MS = 8000 // as in Claude Code, like the waits below
const atHome = () => 25000 + Math.random() * 35000
const away = () => 6000 + Math.random() * 6000

// Every companion there is, read again when the files may have changed.
function useListed(files: number): Listed[] | null {
  const [shipped, setShipped] = useState<Listed[] | null>(null)
  const [own, setOwn] = useState<Listed[] | null>(null)
  useEffect(() => { void listShipped().then(setShipped) }, [])
  useEffect(() => {
    let isOld = false
    listOwn().then(found => isOld || setOwn(found), () => isOld || setOwn(kept => kept ?? []))
    return () => { isOld = true }
  }, [files])
  return useMemo(() => shipped && own && merge(shipped, own), [shipped, own])
}

// The chosen companion, whole. One that stops being readable stays as it was.
function usePack(chosen: Listed | undefined, files: number): { pack: Active | null; isBroken: boolean } {
  const [pack, setPack] = useState<Active | null>(null)
  const [broken, setBroken] = useState('')
  const { id, isOwn = false } = chosen ?? {}
  useEffect(() => {
    if (!id) return
    let isOld = false
    readPack(id, isOwn).then(
      found => {
        if (isOld) return
        setBroken('')
        setPack(was => (JSON.stringify(was) === JSON.stringify(found) ? was : found))
      },
      () => isOld || setBroken(id),
    )
    return () => { isOld = true }
  }, [id, isOwn, files])
  const current = id && pack?.id === id ? pack : null
  return { pack: current, isBroken: !current && !!id && broken === id }
}

// Now and then the avatar leaves its corner, and comes back, but only while it
// is quiet; else it goes straight home.
function useWalk(isQuiet: boolean): Walk {
  const [walk, setWalk] = useState(REST)
  const latest = useRef(REST)
  useEffect(() => {
    const go = (next: Walk) => { setWalk(latest.current = next) }
    if (!isQuiet) return go(hurryHome(latest.current, Date.now()))
    let timer: ReturnType<typeof setTimeout>
    const step = () => {
      const now = Date.now()
      const next = isHome(latest.current, now) ? setOut(Math.random(), now) : goBack(latest.current, now)
      go(next)
      timer = setTimeout(step, next.ms + (isHome(next, now + next.ms) ? atHome() : away()))
    }
    timer = setTimeout(step, atHome())
    return () => clearTimeout(timer)
  }, [isQuiet])
  return walk
}

export default function Avatar() {
  const { state } = useSession()
  const choice = useChoice(MENU)
  const files = useFilesVersion()
  const listed = useListed(files)
  const { pack, isBroken } = usePack(listed?.find(c => c.id === choice), files)
  const [flash, setFlash] = useState<(Flash & { by: string }) | null>(null)
  const [canWander, setCanWander] = useState(true)
  const id = pack?.id

  useEffect(() => {
    if (listed) caretaker.setOptions(MENU, [{ value: OFF, label: 'Off' }, ...listed.map(c => ({ value: c.id, label: c.label }))])
  }, [listed])

  useEffect(() => caretaker.setInstructions(pack ? personaSection(pack, 'pose', false) : ''), [pack])

  useEffect(() => { readSettings().then(s => setCanWander(s.wander !== false), () => undefined) }, [files])

  // caretaker does not check what the agent passes.
  useToolCall('pose', args => {
    const { pose, line } = (args ?? {}) as { pose?: unknown; line?: unknown }
    if (!pack || typeof pose !== 'string' || !Object.hasOwn(pack.svgs, pose)) return
    setFlash({ by: pack.id, pose, line: typeof line === 'string' ? line.slice(0, 80) : '', until: Date.now() + FLASH_MS })
  })
  useEffect(() => {
    if (!flash) return
    const timer = setTimeout(() => setFlash(null), flash.until - Date.now())
    return () => clearTimeout(timer)
  }, [flash])

  const shown = flash && flash.by === id ? flash : null // a line belongs to the companion that said it
  const walk = useWalk(!!pack && state === 'idle' && !shown && canWander)
  const scene = useMemo(() => {
    if (!pack) return null
    const now = Date.now()
    const { pose, line } = currentPose({ state, flash: shown }, pack.svgs, now)
    return { src: picture(backdropScene(pack.svgs[pose]!, line, walk, now)), alt: `${pack.name}: ${pose}` }
  }, [pack, state, shown, walk])

  if (isBroken) return <p style={{ position: 'absolute', insetInline: 0, bottom: 12, margin: 0, textAlign: 'center', color: 'var(--caretaker-muted)' }}>The companion “{choice}” could not be read.</p>
  return scene && <img {...scene} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
}
