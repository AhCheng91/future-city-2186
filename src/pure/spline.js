export const wrap = u => u - Math.floor(u)
const cubic = (a, b, c, d, t) =>
  b + t * 0.5 * (c - a + t * (2*a - 5*b + 4*c - d + t * (3*(b-c) + d-a)))

// t is in control point units, u below is a fraction of the complete arc length.
export function catmull(points, t, out = {}) {
  const n = points.length
  const i = ((Math.floor(t) % n) + n) % n
  const a = points[(i+n-1)%n], b = points[i], c = points[(i+1)%n], d = points[(i+2)%n]
  t = wrap(t)
  out.x = cubic(a.x,b.x,c.x,d.x,t)
  out.y = cubic(a.y,b.y,c.y,d.y,t)
  out.z = cubic(a.z,b.z,c.z,d.z,t)
  return out
}

export function closedSpline(points, divisions = 160) {
  const n = points.length * divisions
  const lengths = new Float64Array(n + 1)
  const tmp = {}, prev = catmull(points, 0)
  for (let i = 1; i <= n; ++i) {
    catmull(points, i / divisions, tmp)
    lengths[i] = lengths[i-1] + Math.hypot(tmp.x-prev.x, tmp.y-prev.y, tmp.z-prev.z)
    Object.assign(prev, tmp)
  }
  const length = lengths[n]
  function sampleAt(u, out) {
    const s = wrap(u) * length
    let l = 0, r = n
    while (r-l > 1) {
      const m = (l+r) >> 1
      if (lengths[m] <= s) l = m
      else r = m
    }
    return catmull(points, (l + (s-lengths[l]) / (lengths[r]-lengths[l])) / divisions, out)
  }
  function tangent(u, out = {}) {
    sampleAt(u - 0.05/length, tmp)
    sampleAt(u + 0.05/length, out)
    out.x -= tmp.x; out.y -= tmp.y; out.z -= tmp.z
    const m = Math.hypot(out.x, out.y, out.z) || 1
    out.x /= m; out.y /= m; out.z /= m
    return out
  }
  return { length, lengths, sampleAt, tangent }
}
