import Link from "next/link";

interface BrandLogoProps {
  href?: string;
  className?: string;
}

export default function BrandLogo({
  href = "/dashboard",
  className = "",
}: BrandLogoProps) {
  return (
    <Link
      href={href}
      className={`dash-brand ${className}`}
      aria-label="Invoice XD Home"
    >
      <img
        src="/logo.png"
        alt="Invoice XD Logo"
        width="40"
        height="40"
        style={{ objectFit: "contain", flexShrink: 0 }}
      />
      <span className="nav-logo-text dash-brand-text">Invoice XD</span>
    </Link>
  );
}
