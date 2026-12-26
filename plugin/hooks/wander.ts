import type { Point, Spot, Walk } from '../types'

// The avatar's outings from its corner, in the scene's units: how far right and
// down of home, and how much it leans. Right of 270 and below 400 it is out of
// the window. Every outing but the stroll keeps to the margin beside the chat.
const HOME: Point = [0, 0, 0]
const BEHIND = 90 // this far left of home it is behind the text
const FAINT = 0.25
const OUTINGS: Point[][] = [
  [HOME, [280, 0, 0], [280, -330, 0], [130, -330, -14]], // leans in from the right edge, beside the chat
  [HOME, [280, 0, 0], [280, 420, 0], [0, 420, 0], [0, 235, 0]], // peeks up from the bottom edge
  [HOME, [-BEHIND, 0, 0], [-420, 0, 0], [-BEHIND, 0, 0], HOME], // a stroll behind the last lines, and back
]
// Where the person put it no edge is near: a few steps up and down on the spot,
// and the stroll. The text is on its left; `setOut` turns it round for a spot in
// the left half of the window.
const FROM_SPOT: Point[][] = [
  [HOME, [40, 0, 0], [-40, 0, 0], HOME],
  OUTINGS[2]!,
]
const PACE = 120 // units a second
const HURRY = 450

export const REST: Walk = { path: [HOME], start: 0, ms: 0 }

const gap = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1])

function along(path: Point[], start: number, pace: number): Walk {
  const length = path.slice(1).reduce((sum, p, i) => sum + gap(path[i]!, p), 0)
  return { path, start, ms: Math.round((length / pace) * 1000) }
}

// Each point with the share of the way (0 to 1) at which it is reached.
export function stops(walk: Walk): { at: number; point: Point }[] {
  let done = 0
  const reached = walk.path.map((point, i) => ({ at: (done += i ? gap(walk.path[i - 1]!, point) : 0), point }))
  return reached.map(({ at, point }) => ({ at: done ? at / done : 1, point }))
}

export function place(walk: Walk, now: number): Point {
  const last = walk.path[walk.path.length - 1]!
  if (now >= walk.start + walk.ms) return last
  const share = Math.max(0, (now - walk.start) / walk.ms)
  const all = stops(walk)
  const i = Math.max(1, all.findIndex(s => s.at >= share))
  const from = all[i - 1]!
  const to = all[i]!
  const k = to.at > from.at ? (share - from.at) / (to.at - from.at) : 1
  return [0, 1, 2].map(n => from.point[n]! + (to.point[n]! - from.point[n]!) * k) as unknown as Point
}

// How strongly the avatar is drawn: faint behind the text, so that it reads.
export function strength([right]: Point, spot: Spot | null = null): number {
  return 1 - (1 - FAINT) * Math.min(1, Math.max(0, (-right * sideOf(spot)) / BEHIND))
}

export function isHome(walk: Walk, now: number): boolean {
  return place(walk, now).every(n => n === 0) && now >= walk.start + walk.ms
}

// `dice` runs from 0 up to 1.
export function setOut(dice: number, now: number, spot: Spot | null = null): Walk {
  const all = spot ? FROM_SPOT : OUTINGS
  const path = all[Math.floor(dice * all.length)]!
  return along(path.map(([right, down, lean]): Point => [right && right * sideOf(spot), down, lean && lean * sideOf(spot)]), now, PACE)
}

// 1 with the text on the avatar's left, as in its corner; -1 with it on the right.
const sideOf = (spot: Spot | null) => (spot && spot.x < 0.5 ? -1 : 1)

// Where a click puts it, whole in the window.
export function spotAt(x: number, y: number): Spot {
  const within = (n: number, edge: number) => Math.min(1 - edge, Math.max(edge, n))
  return { x: within(x, 0.075), y: within(y, 0.12) }
}

export function toSpot(kept: unknown): Spot | null {
  const { x, y } = (kept ?? {}) as Partial<Spot>
  return Number.isFinite(x) && Number.isFinite(y) ? spotAt(x!, y!) : null
}

// It lands on a new spot from just above.
export function land(now: number): Walk {
  return along([[0, -90, 0], HOME], now, HURRY)
}

// Home the way it came.
export function goBack(walk: Walk, now: number): Walk {
  return along([...walk.path].reverse(), now, PACE)
}

// Straight home from wherever it is, when there is something to show.
export function hurryHome(walk: Walk, now: number): Walk {
  return isHome(walk, now) ? walk : along([place(walk, now), HOME], now, HURRY)
}
