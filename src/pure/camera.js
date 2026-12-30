export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
export const damp = (from, to, rate, dt) => to + (from-to) * Math.exp(-rate*dt)
export function chaseFov(speed=0,boost=0,turbo=0){
  return turbo>0?86:boost>0?78:58+6*clamp(speed/120||0,0,1)
}
export const bank = steer => clamp(steer, -1, 1) * 0.32
export const zoom = r => clamp(r, 5, 110)
export const pitch = phi => clamp(phi, 0.14, Math.PI/2 + 0.56)
export const wheel = (r, delta) => zoom(r * Math.exp(delta * 0.0014))
export const pinch = (r, before, after) => zoom(r * Math.max(1,before)/Math.max(1,after))
export function cartesian(theta, phi, radius, out = {}) {
  const h = radius * Math.sin(phi)
  out.x = h * Math.sin(theta)
  out.y = radius * Math.cos(phi)
  out.z = h * Math.cos(theta)
  return out
}
export function spherical(x,y,z) {
  const radius = Math.hypot(x,y,z)
  return { theta: Math.atan2(x,z), phi: Math.acos(y/(radius || 1)), radius }
}
