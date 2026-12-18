/** Set when the user moves around via the navbar: those moves should not show the full-screen loader. */
export function markSkipLoader() {
  (window as unknown as { __skipLoader?: boolean }).__skipLoader = true;
  window.setTimeout(() => {
    (window as unknown as { __skipLoader?: boolean }).__skipLoader = false;
  }, 4000);
}

export function shouldSkipLoader() {
  return typeof window !== "undefined" && !!(window as unknown as { __skipLoader?: boolean }).__skipLoader;
}
