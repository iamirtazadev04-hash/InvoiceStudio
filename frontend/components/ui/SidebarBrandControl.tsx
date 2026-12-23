"use client";

import BrandLogo from "./BrandLogo";

interface SidebarBrandControlProps {
  isCollapsed: boolean;
  onToggle: () => void;
  toggleClassName: string;
}

export default function SidebarBrandControl({
  isCollapsed,
  onToggle,
  toggleClassName,
}: SidebarBrandControlProps) {
  const toggleIcon = (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="18" height="18" x="3" y="3" rx="4" />
      <path d="M9 3v18" />
    </svg>
  );

  return (
    <div
      className={`sidebar-brand-control${isCollapsed ? " is-collapsed" : ""}`}
    >
      {isCollapsed ? (
        <button
          className={`${toggleClassName} sidebar-brand-control-toggle`}
          type="button"
          aria-label="Expand sidebar"
          title="Expand sidebar"
          onClick={onToggle}
        >
          <img
            src="/logo.png"
            alt=""
            width="36"
            height="22"
            style={{
              objectFit: "contain",
              filter:
                "brightness(0) saturate(100%) invert(49%) sepia(32%) saturate(277%) hue-rotate(357deg) brightness(108%) contrast(124%)",
            }}
          />
          {toggleIcon}
        </button>
      ) : (
        <>
          <BrandLogo href="/dashboard" />
          <button
            className={`${toggleClassName} sidebar-brand-control-toggle`}
            type="button"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            onClick={onToggle}
          >
            {toggleIcon}
          </button>
        </>
      )}
    </div>
  );
}
