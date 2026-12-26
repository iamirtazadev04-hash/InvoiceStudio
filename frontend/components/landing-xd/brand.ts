/* Colours taken from a logo the visitor picks. Everything runs in the browser; nothing is uploaded. */

/* every colour used by InvoicePaper.tsx */
const PALETTE = ["#1c2550", "#1d3a36", "#1f2a1a", "#1f2a1f", "#1f5048", "#1f7a70", "#22337f", "#2a3b8f", "#2b2623", "#2f3d2c", "#2f8c80", "#3247ab", "#35202a", "#44600f", "#4a5cbb", "#4aa79b", "#4f7a74", "#56751a", "#6274cf", "#646c94", "#667060", "#7a6f66", "#806a72", "#8f4457", "#8f4a5c", "#97c23e", "#ab6276", "#b4461f", "#c78293", "#cc5530", "#d3e8e4", "#d3ec77", "#d6efea", "#d9ddf3", "#db5f3c", "#dfe6cf", "#e6e9fb", "#e6f0cc", "#eadfd2", "#eedcdd", "#f0a861", "#f3fcfa", "#f5e4e6", "#f6e3d8", "#f6f7ff", "#fafcf2", "#fdf8f1", "#ffd684", "#fff6d6", "#fff8f6"];

function hsl(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l];
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}

function toHex(h: number, s: number, l: number) {
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255).toString(16).padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/* the colour's lightness is kept, so text stays as readable as in the original design */
export function recolor(hex: string, brand: string) {
  const [h, s] = hsl(brand);
  const [, ownSaturation, l] = hsl(hex);
  return toHex(h, s < 0.12 ? s : Math.min(ownSaturation, Math.max(s, 0.35)), l);
}

export function paperVars(brand: string): [string, string][] {
  return PALETTE.map((hex) => [`--c-${hex.slice(1)}`, recolor(hex, brand)]);
}

/* light page backgrounds, one per design so the carousel still changes as it turns */
export function backdrop(brand: string, design: number) {
  const [h, s] = hsl(brand);
  return toHex(h, s < 0.12 ? s : Math.min(0.75, Math.max(s, 0.45)), [0.72, 0.76, 0.7, 0.78, 0.74][design]);
}

/* the logo's main colour: the most common saturated hue, or dark grey for a black-and-white logo */
export function mainColor(image: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0, 64, 64);
  const pixels = context.getImageData(0, 0, 64, 64).data;
  const buckets = Array.from({ length: 24 }, () => [0, 0, 0, 0]); // weight, r, g, b
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 200) continue;
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const [h, s, l] = hsl(`#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`);
    if (s < 0.25 || l < 0.12 || l > 0.9) continue;
    const bucket = buckets[Math.floor(h / 15) % 24];
    bucket[0] += s;
    bucket[1] += r * s;
    bucket[2] += g * s;
    bucket[3] += b * s;
  }
  const [weight, r, g, b] = buckets.reduce((best, next) => (next[0] > best[0] ? next : best));
  if (!weight) return "#3a3a3a";
  return `#${[r, g, b].map((v) => Math.round(v / weight).toString(16).padStart(2, "0")).join("")}`;
}
