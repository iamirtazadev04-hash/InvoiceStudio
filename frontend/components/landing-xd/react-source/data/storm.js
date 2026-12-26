/* The twenty objects that fly past at the end of section 2. Seeded, so every visit looks the same.
   a: angle, ph: phase, sp: spin, f: size factor */
let seed = 7;
function rnd() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

export const STORM = Array.from({ length: 20 }, (_, i) => ({
  bit: Math.floor(rnd() * 5),
  a: (i / 20) * 6.283 * 3 + rnd() * 1.2,
  ph: i / 20 + rnd() * 0.03,
  sp: (rnd() * 2 - 1) * 360,
  f: 0.7 + rnd() * 0.7,
}));
