import { useEffect, useMemo, useState } from 'react'
import { useToolCall } from '@caretaker/ui'

import type { Active, Flash } from '../../types'
import { type Listed, listOwn, listShipped, merge, readPack } from './packs'
import { toFlash } from './pose'

// What the avatar and the panel's card both need to know of the companion. Only
// names every caretaker has may be imported here: one more stops the avatar on
// the older ones.
export const MENU = 'companion'

// Where the avatar lives, the other menu. In the panel, it still stands behind
// the chat while the panel's section is out of sight.
export const SEAT = 'seat'
export const BEHIND = 'backdrop' // as Claude Code's own option calls it

// Every companion there is, read again when the files may have changed.
export function useListed(files: number): Listed[] | null {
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
export function usePack(chosen: Listed | undefined, files: number): { pack: Active | null; isBroken: boolean } {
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

// The pose the agent asked for and its line, while they last.
export function useFlash(pack: Active | null): Flash | null {
  const [flash, setFlash] = useState<(Flash & { by: string }) | null>(null)
  useToolCall('pose', args => {
    const next = toFlash(args, pack, Date.now())
    if (next && pack) setFlash({ ...next, by: pack.id })
  })
  useEffect(() => {
    if (!flash) return
    const timer = setTimeout(() => setFlash(null), flash.until - Date.now())
    return () => clearTimeout(timer)
  }, [flash])
  return flash && flash.by === pack?.id ? flash : null // a line belongs to the companion that said it
}
