export const LENGTH = 2400;
export const clamp = (x, l = 0, h = 1) => Math.max(l, Math.min(h, x)),
  mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  let t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const rng = (s) => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
const { sin, cos, abs } = Math;
export function center(s) {
  return (
    smooth(25, 162, s) * (23 * sin((s - 23) / 64) + 9 * sin((s - 104) / 34) + 17 * sin(s / 112 + 0.7)) +
    3.1 * sin(s / 36) * smooth(5, 47, s)
  );
}
export function tangent(s) {
  return center(s + 0.5) - center(s - 0.5);
}
export function width(s) {
  return (
    13.5 - 4.35 * (1 - smooth(4, 53, s)) + 1.5 * sin(s / 69) + 1.05 * sin(s / 37 + 0.8) + 1.05 * cos(s / 23)
  );
}
export function altitude(s) {
  return (
    -0.323 * s -
    3.1 * sin(s / 33) -
    2.28 * sin((s - 13) / 51) -
    0.46 * sin(s / 12 + 0.1) -
    0.15 * sin(s / 6.3)
  );
}
export function ground(x, s) {
  let d = x - center(s),
    a = abs(d),
    w = width(s);
  let g =
    altitude(s) +
    0.044 * sin(d * 0.63 + s * 0.21) +
    0.065 * cos(d * 0.44 - s * 0.11) +
    0.014 * sin(d * 2 + s * 0.57);
  g += d * (0.032 * sin(s * 0.05) - 0.042 * sin((s - 23) / 64)) * smooth(0, 75, s);
  let t = smooth(w - 3, w + 7, a);
  if (t > 0) {
    g +=
      t *
      (1.3 +
        0.6 * sin(x * 0.47 + s * 0.11) +
        0.53 * sin(x * 0.32 - s * 0.26) +
        0.15 * cos(x * 1.5 + s * 0.71));
    g += Math.max(0, a - w - 4) * (0.17 + 0.22 * sin(s / 74 + x * 0.009) + 0.09 * cos(x * 0.085 + s / 21));
  }
  return g;
}
export function generateGates() {
  let gates = [],
    rand = rng(12714);
  for (let s = 15, i = 0; s < LENGTH - 36; i++, s += i === 1 ? 39 : 48 + Math.round(rand() * 21)) {
    let side = (i % 2 === 0 ? -1 : 1) * (Math.floor(i / 7) % 2 ? -1 : 1);
    let offset = i === 0 ? -0.6 : side * (2.35 + rand() * 3.5);
    gates.push({ s, offset, x: center(s) + offset, half: i < 3 ? 4.05 : 3.48 + rand() * 0.53, i });
  }
  return gates;
}
