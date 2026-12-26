import { expect, test } from 'claude-code/testing'

import { backdropScene } from './scene'
import { REST, goBack, hurryHome, isHome, place, setOut, spotAt, strength, toSpot } from './wander'

const POSE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"/>'

test('every outing starts at home and ends at home, there and back', async () => {
  for (const dice of [0, 0.5, 0.99]) {
    const out = setOut(dice, 1000)
    expect([...place(out, 1000)]).toEqual([0, 0, 0])
    expect(isHome(out, 1000)).toBe(false) // under way
    const end = 1000 + out.ms
    const back = isHome(out, end) ? out : goBack(out, end)
    expect([...place(back, end)]).toEqual([...place(out, end)]) // no jump at the turn
    expect(isHome(back, end + back.ms)).toBe(true)
  }
})

test('called home halfway, it leaves from where it is', async () => {
  const out = setOut(0.99, 0)
  const here = place(out, 2000)
  expect(Math.round(here[0])).toBe(-240)
  const home = hurryHome(out, 2000)
  expect([...place(home, 2000)]).toEqual([...here])
  expect(isHome(home, 2000 + home.ms)).toBe(true)
  expect(hurryHome(REST, 5)).toBe(REST)
})

test('a redraw goes on with the walk, and the resting place needs no animation', async () => {
  const out = setOut(0, 1000)
  expect(backdropScene(POSE, '', out, 1400).includes('linear -400ms both')).toBe(true)
  const there = backdropScene(POSE, '', out, 1000 + out.ms)
  expect(there.includes('animation')).toBe(false)
  expect(there.includes('rotate(-14)')).toBe(true)
})

test('behind the text the avatar is faint, at home and in the margin it is not', async () => {
  expect(strength([0, 0, 0])).toBe(1)
  expect(strength([280, -330, 0])).toBe(1)
  expect(strength([-45, 0, 0])).toBe(0.625)
  expect(strength([-420, 0, 0])).toBe(0.25)
})

test('from a spot it strolls toward the text, whichever side that is on', async () => {
  const far = (x: number) => { const out = setOut(0.99, 0, { x, y: 0.5 }); return place(out, out.ms / 2) }
  expect(far(0.9)[0]).toBe(-420)
  expect(far(0.1)[0]).toBe(420)
  expect(strength(far(0.1), { x: 0.1, y: 0.5 })).toBe(0.25)
  expect(strength(far(0.1), { x: 0.9, y: 0.5 })).toBe(1)
})

test('a spot is whole in the window, and a kept one that makes no sense is none', async () => {
  expect(spotAt(1, 0)).toEqual({ x: 0.925, y: 0.12 })
  expect(toSpot({ x: 0.5, y: 2 })).toEqual({ x: 0.5, y: 0.88 })
  for (const bad of [null, {}, { x: '0.5', y: 0.5 }, { x: 0.5 }]) expect(toSpot(bad)).toBe(null)
})
