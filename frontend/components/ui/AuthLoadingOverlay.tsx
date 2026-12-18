"use client";

import ParticleLogoLoader from "./ParticleLogoLoader";

/** Full-screen Invoice XD loader shown while a login / signup request is running. */
export default function AuthLoadingOverlay({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[10000] grid place-items-center bg-[#171615]/95 backdrop-blur-sm"
    >
      <ParticleLogoLoader size={220} label={label} />
    </div>
  );
}
