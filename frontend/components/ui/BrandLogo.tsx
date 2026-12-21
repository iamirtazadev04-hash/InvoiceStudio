import Link from "next/link";
import type { MouseEventHandler } from "react";

interface BrandLogoProps {
  href?: string;
  className?: string;
  ariaLabel?: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}

export default function BrandLogo({
  href = "/dashboard",
  className = "",
  ariaLabel = "Invoice XD Home",
  onClick,
}: BrandLogoProps) {
  return (
    <Link
      href={href}
      className={`dash-brand ${className}`}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      <img
        src="/logo.png"
        alt="Invoice XD Logo"
        width="40"
        height="40"
        style={{
          objectFit: "contain",
          flexShrink: 0,
          filter:
            "brightness(0) saturate(100%) invert(8%) sepia(8%) saturate(585%) hue-rotate(349deg) brightness(95%) contrast(94%)",
        }}
      />
      <span className="nav-logo-text dash-brand-text">Invoice XD</span>
    </Link>
  );
}
