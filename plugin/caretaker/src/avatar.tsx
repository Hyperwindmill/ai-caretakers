import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { caretaker, useChoice, useFilesVersion, useSession } from '@caretaker/ui'

import type { Walk } from '../../types'
import { currentPose, personaSection } from '../../hooks/pack'
import { backdropScene } from '../../hooks/scene'
import { REST, goBack, hurryHome, isHome, setOut } from '../../hooks/wander'
import { MENU, useFlash, useListed, usePack } from './companion'
import { picture, readSettings } from './packs'

const OFF = 'off'
// As long as in Claude Code.
const atHome = () => 25000 + Math.random() * 35000
const away = () => 6000 + Math.random() * 6000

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

// Whether the card in caretaker's panel is on screen. A caretaker before 0.64 has
// no such panel and says nothing; its `usePanelOpen` cannot be imported there.
const isCardShown = () => caretaker.getContext().panel === true

export default function Avatar() {
  const { state } = useSession()
  const choice = useChoice(MENU)
  const files = useFilesVersion()
  const listed = useListed(files)
  const { pack, isBroken } = usePack(listed?.find(c => c.id === choice), files)
  const flash = useFlash(pack)
  const isInPanel = useSyncExternalStore(caretaker.subscribe, isCardShown)
  const [canWander, setCanWander] = useState(true)

  useEffect(() => {
    if (listed) caretaker.setOptions(MENU, [{ value: OFF, label: 'Off' }, ...listed.map(c => ({ value: c.id, label: c.label }))])
  }, [listed])

  useEffect(() => caretaker.setInstructions(pack ? personaSection(pack, 'pose', false) : ''), [pack])

  useEffect(() => { readSettings().then(s => setCanWander(s.wander !== false), () => undefined) }, [files])

  const walk = useWalk(!!pack && state === 'idle' && !flash && canWander && !isInPanel)
  const scene = useMemo(() => {
    if (!pack || isInPanel) return null
    const now = Date.now()
    const { pose, line } = currentPose({ state, flash }, pack.svgs, now)
    return { src: picture(backdropScene(pack.svgs[pose]!, line, walk, now)), alt: `${pack.name}: ${pose}` }
  }, [pack, state, flash, walk, isInPanel])

  if (isBroken && !isInPanel) return <p style={{ position: 'absolute', insetInline: 0, bottom: 12, margin: 0, textAlign: 'center', color: 'var(--caretaker-muted)' }}>The companion “{choice}” could not be read.</p>
  return scene && <img {...scene} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
}
