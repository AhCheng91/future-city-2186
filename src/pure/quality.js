export const tiers = {
  low:      { name: '流畅', dpr: 1, reflection: 0, dof: 0.35, taps: 6, rain: 800, msaa: 0, hint: 'DPR 1.0 · 反射关闭' },
  balanced: { name: '均衡', dpr: 1.5, reflection: 0.5, dof: 0.5, taps: 12, rain: 1500, msaa: 2, hint: 'DPR 1.5 · 半分辨率反射' },
  ultra:    { name: '极致', dpr: 2, reflection: 0.8, dof: 0.8, taps: 20, rain: 2400, msaa: 4, hint: 'DPR 2.0 · 高分辨率反射' }
}
export const tierId = id => Object.hasOwn(tiers, id) ? id : 'balanced'
export const resolvePixelRatio = (dpr, id) => Math.min(dpr || 1, tiers[tierId(id)].dpr)
export function effectiveFlags(flags, id) {
  return { ...flags, planarReflection: flags.planarReflection && tiers[tierId(id)].reflection > 0 }
}
