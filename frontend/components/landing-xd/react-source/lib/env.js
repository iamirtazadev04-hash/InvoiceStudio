export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const touch = !matchMedia('(pointer: fine)').matches;
