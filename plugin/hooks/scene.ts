import type { Spot, Walk } from '../types'
import { REST, place, stops, strength } from './wander'

// The window backdrop as one SVG: the pose in the bottom right corner, beside
// the conversation and above the message box, with the line in a bubble over it.
// The scene is pinned to that corner and scales with the window.
const W = 1600
const H = 1000
const SIZE = 230 // the avatar's side
const X = W - SIZE - 40
const Y = H - SIZE - 170 // clear of the message box
const WRAP = 26 // characters on a bubble's row
const ROW = 26
const HOP_MS = 480
// In a narrow window the text reaches the avatar's corner too.
const NARROW = '@media (max-width:1200px){.companion-seat{opacity:.4}}'

function escape(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function wrap(line: string, width: number): string[] {
  const rows: string[] = []
  for (const word of line.split(/\s+/).filter(Boolean).flatMap(w => w.match(new RegExp(`.{1,${width}}`, 'gu')) ?? [])) {
    const last = rows[rows.length - 1]
    if (last !== undefined && last.length + 1 + word.length <= width) rows[rows.length - 1] = `${last} ${word}`
    else rows.push(word)
  }
  return rows
}

function bubble(line: string, spot: Spot | null): string {
  const rows = wrap(line, WRAP)
  if (!rows.length) return ''
  const w = Math.max(...rows.map(r => r.length)) * 11 + 36
  const h = rows.length * ROW + 22
  const tail = X + SIZE / 2
  // Toward the middle of the window from wherever the avatar is, and under it
  // near the top.
  const x = spot ? Math.round(tail - w * Math.min(0.85, Math.max(0.15, spot.x))) : W - 40 - w
  const isUnder = spot !== null && spot.y < 0.3
  const y = isUnder ? Y + SIZE + 14 : Y - h - 14
  const [edge, tip] = isUnder ? [y + 1, y - 14] : [y + h - 1, y + h + 14]
  // Outlined, so it shows on a light window too; the tail covers the outline where it joins.
  const look = 'fill="#fffdf7" stroke="#2a241d" stroke-width="2"'
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" ${look}/>`
    + `<path d="M${tail - 12} ${edge}L${tail} ${tip}L${tail + 12} ${edge}" ${look}/>`
    + rows.map((r, i) => `<text x="${x + w / 2}" y="${y + 30 + i * ROW}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="20" fill="#2a241d">${escape(r)}</text>`).join('')
}

// The walk as CSS, already under way by the time that has passed: whatever makes
// the scene redraw, the avatar goes on from where it was. Its resting place is
// in the markup too, for people whose app takes the animation out.
function motion(walk: Walk, now: number, spot: Spot | null): { style: string; rest: string } {
  const [right, down, lean] = place(walk, Infinity)
  const rest = `transform="translate(${X + SIZE / 2 + right} ${Y + SIZE + down}) rotate(${lean})" opacity="${strength([right, down, lean], spot)}"`
  const past = Math.max(0, Math.round(now - walk.start))
  if (past >= walk.ms) return { style: spot ? '' : `<style>${NARROW}</style>`, rest }
  const frames = stops(walk).map(({ at, point: [r, d, l] }) =>
    `${+(at * 100).toFixed(2)}%{transform:translate(${Math.round(X + SIZE / 2 + r)}px,${Math.round(Y + SIZE + d)}px) rotate(${Math.round(l)}deg);opacity:${strength([r, d, l], spot)}}`).join('')
  const hops = Math.max(1, Math.round(walk.ms / HOP_MS))
  return {
    style: `<style>${spot ? '' : NARROW}@keyframes companion-walk{${frames}}@keyframes companion-hop{50%{transform:translate(0,-16px)}}`
      + `.companion-walk{animation:companion-walk ${walk.ms}ms linear -${past}ms both}`
      + `.companion-hop{animation:companion-hop ${walk.ms / hops}ms ease-in-out -${past}ms ${hops}}</style>`,
    rest,
  }
}

// `pose` is a pack's SVG, drawn in a 200 by 200 box; what stands before its
// root element (an XML declaration) may not be nested.
export function backdropScene(pose: string, line: string, walk: Walk = REST, now = 0, spot: Spot | null = null): string {
  const { style, rest } = motion(walk, now, spot)
  const drawing = `<g class="companion-seat"><g class="companion-walk" ${rest}><g class="companion-hop">`
    + `<svg x="${-SIZE / 2}" y="${-SIZE}" width="${SIZE}" height="${SIZE}" viewBox="0 0 200 200">${pose.slice(pose.indexOf('<svg'))}</svg>`
    + `</g></g></g>${bubble(line, spot)}`
  const corner = 'preserveAspectRatio="xMaxYMax meet"'
  if (!spot) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${corner}>${style}${drawing}</svg>`
  // The same scene as large as ever, with the avatar's middle in its bottom right
  // corner, and that corner moved to the spot: no need to know the window's shape.
  const part = (n: number) => `${+((n - 1) * 100).toFixed(2)}%`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">${style}`
    + `<svg x="${part(spot.x)}" y="${part(spot.y)}" width="100%" height="100%" viewBox="${X + SIZE / 2 - W} ${Y + SIZE / 2 - H} ${W} ${H}" ${corner} overflow="visible">${drawing}</svg></svg>`
}
