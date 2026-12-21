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
        background: "#f1ece6",
        color: "#1c1916",
        textAlign: "center",
      }}
    >
      <div>
        <div style={{ marginBottom: "20px", display: "flex", justifyContent: "center" }}>
          <BrandLogo href="/" />
        </div>
        <p style={{ margin: "0 0 12px", color: "#a8906b", fontSize: "14px", fontWeight: 700 }}>
          404
        </p>
        <h1 id="not-found-title" style={{ margin: "0 0 12px", fontSize: "36px", color: "#1c1916" }}>
          Page not found
        </h1>
        <p style={{ margin: "0 0 24px", color: "#5c554c" }}>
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
            background: "#1c1916",
            color: "#ffffff",
            fontWeight: 700,
          }}
        >
          Back to home
        </Link>
      </div>
    </main>
  );
}
