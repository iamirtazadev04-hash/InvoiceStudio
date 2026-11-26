import Link from "next/link";
import BrandLogo from "../components/ui/BrandLogo";

export default function NotFound() {
  return (
    <main
      aria-labelledby="not-found-title"
      style={{
        display: "grid",
        minHeight: "100vh",
        placeItems: "center",
        padding: "24px",
        background: "#171615",
        color: "#f2ede4",
        textAlign: "center",
      }}
    >
      <div>
        <div style={{ marginBottom: "20px", display: "flex", justifyContent: "center" }}>
          <BrandLogo href="/" />
        </div>
        <p style={{ margin: "0 0 12px", color: "#d6c5a7", fontSize: "14px" }}>
          404
        </p>
        <h1 id="not-found-title" style={{ margin: "0 0 12px", fontSize: "36px" }}>
          Page not found
        </h1>
        <p style={{ margin: "0 0 24px", color: "#b8aea1" }}>
          The page you’re looking for doesn’t exist or has moved.
        </p>
        <Link
          href="/"
          style={{
            display: "inline-flex",
            minHeight: "46px",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 22px",
            borderRadius: "24px",
            background: "#d6c5a7",
            color: "#171615",
            fontWeight: 700,
          }}
        >
          Back to home
        </Link>
      </div>
    </main>
  );
}
