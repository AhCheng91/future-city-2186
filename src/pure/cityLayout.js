import { mulberry32 } from './prng.js'

export const canalHalfWidth = 19
export const embankmentWidth = 10
export const startZ = 400
export const cityHalfLength = 530
export const prototypes = ['glass', 'steel', 'stone']

export function cityLayout(seed = 2186) {
  const random = mulberry32(seed)
  const buildings = []
  const bridge = { z: 38, x: 49, width: 33, height: 92, towerHeight: 216 }
  const spire = { x: 123, z: -342, height: 284 }
  const platforms = [
    { x: -25, z: 243, y: 51, radius: 12 },
    { x: 26, z: 164, y: 73, radius: 15 },
    { x: -30, z: -175, y: 34, radius: 17 },
  ]
  // Three staggered strips on each bank. Reserve entire blocks for the landmarks.
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 36; i++) {
        const z = (i - 17.5) * 29 + random() * 3 - 1.5 + (row % 2) * 5
        if (row === 0 && Math.abs(z - bridge.z) < 38) continue
        if (row === 2 && side > 0 && Math.abs(z - spire.z) < 33) continue
        const w = 17 + random() * (row ? 17 : 12)
        const d = 16 + random() * 9
        const x = side * (31 + w / 2 + random() * 6 + row * 41)
        const central = 1 - Math.abs(z) / cityHalfLength
        let h = 25 + random() * 50 + central * (30 + random() * 65) + row * 23
        if (!row && z > 70 && z < 355) h *= 0.54 + random() * 0.51
        buildings.push({ x, z, w, d, h: Math.max(25, Math.min(h, 220)),
          type: prototypes[Math.floor(random() * 3)], row, side })
      }
    }
  }
  const lanes = [-12, 11, -6, 15, -19].map((x, i) => ({
    x, y: [19, 23, 38, 49, 58][i], direction: i % 2 ? -1 : 1,
    speed: [27, 38, 49, 44, 34][i], length: 1000,
  }))
  const track = [[18, -470], [20, -320], [17, -110], [22, 110], [15, 275], [18, 444],
    [26, 505], [29, 350], [28, 120], [29, -130], [28, -385], [25, -507]]
    .map(([x, z]) => ({x, y: 14.5, z}))
  return { buildings, bridge, spire, platforms, track, lanes, canalHalfWidth, embankmentWidth }
}
