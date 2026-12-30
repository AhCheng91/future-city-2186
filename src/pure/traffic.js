import { point } from './circuit.js'
import { mulberry32 } from './prng.js'
import { wrap } from './spline.js'

export const minGap = 55
export const speedLimit = [22, 52]

export function traffic(lanes, seed = 86) {
  const random = mulberry32(seed)
  const cars = []
  // A lane is a moving convoy. A common phase advance keeps gaps, including the seam.
  for (const lane of lanes) {
    const count = Math.min(8, Math.floor(lane.length / (2 * minGap)))
    const offset = random() + lane.direction*.28
    for (let i = 0; i < count; i++) {
      const u = wrap((i + random() * 0.4 + offset) / count)
      cars.push({ u, lane, speed: lane.speed, s:u*lane.length,...point(u*lane.length,lane.lateral,lane.y) })
    }
  }
  const origin=cars.map(c=>c.u)
  let time=0
  function at(t) {
    time=t
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i]
      c.u = wrap(origin[i] + c.lane.direction * c.speed * t / c.lane.length)
      c.s = c.u*c.lane.length
      point(c.s,c.lane.lateral,c.lane.y,c)
    }
  }
  return { cars, at, step:dt=>at(time+dt) }
}
