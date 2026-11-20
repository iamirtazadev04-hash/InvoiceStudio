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
      aria-label="Invoice Studio Home"
    >
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ flexShrink: 0 }}
        aria-hidden="true"
      >
        <rect
          width="28"
          height="28"
          rx="7"
          fill="linear-gradient(135deg, #2c251d 0%, #171512 100%)"
          stroke="#c4a572"
          strokeWidth="1.2"
          strokeOpacity="0.5"
        />
        <path
          d="M8 8.5h12M8 13.5h7.5M8 18.5h12"
          stroke="#f0e2cd"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="18.5" cy="13.5" r="1.5" fill="#d4af37" />
      </svg>
      <span className="dash-brand-text">Invoice Studio</span>
    </Link>
  );
}
