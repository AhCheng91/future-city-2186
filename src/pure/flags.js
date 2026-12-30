import { effectiveFlags } from './quality.js'
const ids = ['volumetric', 'pbr', 'planarReflection', 'atmosphere', 'dof']
export const names = () => ids.slice()
export function createFlags() {
  const values = Object.fromEntries(ids.map(k => [k, true]))
  return {
    names,
    set(k, v) { if (ids.includes(k)) values[k] = !!v },
    toggle(k) { if (ids.includes(k)) values[k] = !values[k] },
    setAll(v) { for (const k of ids) values[k] = !!v },
    snapshot: () => ({ ...values }),
    effective: id => effectiveFlags(values, id),
  }
}
