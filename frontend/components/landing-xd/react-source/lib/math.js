export var clamp = function (x, a, b) {
    return Math.max(a == null ? 0 : a, Math.min(b == null ? 1 : b, x));
  },
  mix = function (a, b, t) {
    return a + (b - a) * t;
  },
  mod = function (a, n) {
    return ((a % n) + n) % n;
  };
/* cubic-bezier(x1,y1,x2,y2) solved per frame */
export function bez(a, b, c, d) {
  return function (x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var t = x;
    for (var i = 0; i < 7; i++) {
      var u = 1 - t,
        f = 3 * u * u * t * a + 3 * u * t * t * c + t * t * t - x,
        g = 3 * u * u * a + 6 * u * t * (c - a) + 3 * t * t * (1 - c);
      if (Math.abs(g) < 1e-5) break;
      t = clamp(t - f / g);
    }
    var v = 1 - t;
    return 3 * v * v * t * b + 3 * v * t * t * d + t * t * t;
  };
}
export var GLIDE = bez(0.25, 0.75, 0.2, 1),
  SOFT = bez(0.16, 1, 0.3, 1),
  IO = function (t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };
