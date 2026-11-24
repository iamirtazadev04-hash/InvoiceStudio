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
        width="28"
        height="28"
        style={{ objectFit: "contain", flexShrink: 0 }}
      />
      <span className="dash-brand-text">Invoice XD</span>
    </Link>
  );
}
