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
      cars.push({ u, lane, speed: lane.speed, z: (u - 0.5) * lane.length })
    }
  }
  function step(dt) {
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i]
      c.u = wrap(c.u + c.lane.direction * c.speed * dt / c.lane.length)
      c.z = (c.u - 0.5) * c.lane.length
    }
  }
  return { cars, step }
}
