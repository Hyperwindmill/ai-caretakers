import { useMemo } from 'react'
import { useChoice, useFilesVersion, useSession } from '@caretaker/ui'

import { currentPose } from '../../hooks/pack'
import { BEHIND, MENU, SEAT, useFlash, useListed, usePack } from './companion'
import { picture } from './packs'

// The companion in caretaker's panel. It only shows: the menu's options and the
// agent's instructions are the avatar's, or the agent would be told twice.

// In a narrow panel the line stands beside the drawing, else under the role, so
// that the card fits its height either way.
const CSS = `
.card{box-sizing:border-box;min-height:100%;padding:12px;display:grid;grid-template:"pic line" auto "text text" auto/112px minmax(0,1fr);align-content:center;align-items:center;gap:8px 12px;line-height:1.4}
.card img{grid-area:pic;display:block;width:100%;aspect-ratio:1}
.card .text{grid-area:text}
.text{overflow-wrap:anywhere}
.text strong{color:var(--caretaker-text);display:block;font-size:16px}
.role,.note{color:var(--caretaker-muted)}
.card .line{grid-area:line;margin:0;padding:8px 12px;justify-self:start;overflow-wrap:anywhere;background:var(--caretaker-surface);border:1px solid var(--caretaker-border);border-radius:12px}
.card:not(.speaks) .line{visibility:hidden}
.note{margin:0;padding:6px 0}
@media (min-width:380px){
.card{grid-template:"pic text"/minmax(0,2fr) minmax(0,3fr);column-gap:20px}
.card.speaks{grid-template:"pic text" 1fr "pic line" 1fr/minmax(0,2fr) minmax(0,3fr)}
.card img{max-width:200px;justify-self:center}
.card.speaks .text{align-self:end}
.card .line{align-self:start}
.card:not(.speaks) .line{display:none}
}
`

export default function Card() {
  const { state } = useSession()
  const choice = useChoice(MENU)
  const isBehind = useChoice(SEAT) === BEHIND
  const files = useFilesVersion()
  const listed = useListed(files)
  const chosen = listed?.find(c => c.id === choice)
  const { pack, isBroken } = usePack(chosen, files)
  const flash = useFlash(pack)
  const { pose, line } = currentPose({ state, flash }, pack?.svgs ?? {}, Date.now())
  const svg = pack?.svgs[pose]
  const src = useMemo(() => svg && picture(svg), [svg])

  return (
    <>
      <style>{CSS}</style>
      {pack && isBehind ? (
        <div className="text note">
          <strong>{pack.name}</strong>
          <span className="role">{pack.role}</span>
        </div>
      ) : pack ? (
        <div className={line ? 'card speaks' : 'card'}>
          <img src={src} alt={`${pack.name}: ${pose}`} />
          <div className="text">
            <strong>{pack.name}</strong>
            <span className="role">{pack.role}</span>
          </div>
          <p className="line" role="status">{line}</p>
        </div>
      ) : isBroken ? <p className="note">The companion “{choice}” could not be read.</p>
        : listed && choice && !chosen ? <p className="note">No companion yet: choose one from the menu.</p> : null}
    </>
  )
}
