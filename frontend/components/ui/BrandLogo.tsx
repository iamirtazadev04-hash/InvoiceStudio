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
            "brightness(0) saturate(100%) invert(49%) sepia(32%) saturate(277%) hue-rotate(357deg) brightness(108%) contrast(124%)",
        }}
      />
      <span className="nav-logo-text dash-brand-text" style={{ color: "#a8906b" }}>
        Invoice XD
      </span>
    </Link>
  );
}
