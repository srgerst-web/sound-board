export const readLook = async (where = 'data/look.json?v=12271649') => { const r = await fetch(where); if (!r.ok) throw new Error('look.json is missing'); return r.json(); };
export function dress(list, look) {
  const of = kind => look.things.filter(t => t.kind === kind), up = look.kinds.fire.above, hue = n => look.colours[n];
  const lights = look.things.flatMap(t => t.kind === 'glow' ? [[...t.at, t.power, t.size, 0]] : t.kind === 'fire' ? [[t.at[0], t.at[1] + up, t.at[2], t.power, t.size, 1]] : []);
  return { ...list, tints: look.areas.map(a => hue(a.colour)), lights, bake: { ...look.rules.light, ...look.rules.hue, reach: look.rules.hollow.reach },
    fires: of('fire').map(t => t.at), water: of('pool').map(t => [...t.at, t.size]), pools: of('pool').map(t => hue(t.colour)), shafts: of('shaft').map(t => ({ at: t.at, top: t.top, r: t.size, hue: hue(t.colour) })), chains: of('chain').map(t => ({ at: t.at, long: t.size, hue: hue(t.hue) })) };
}
export const num = v => Array.isArray(v) ? `vec${v.length}(${v.map(num)})` : Number.isInteger(v) ? v + '.' : String(v);
export const ramp = (r, x) => r[0] < r[1] ? `smoothstep(${num(r[0])}, ${num(r[1])}, ${x})` : `(1. - smoothstep(${num(r[1])}, ${num(r[0])}, ${x}))`;
