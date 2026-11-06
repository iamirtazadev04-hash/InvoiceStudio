import Link from "next/link";

export default function Footer() {
  return (
    <footer className="landing-footer" id="about">
      <div className="footer-brand">
        <Link className="footer-logo" href="/">
          <span aria-hidden="true">N</span> Invoice Studio
        </Link>
        <p className="footer-description">
          Create with care. Review before you share. Your public invoice draft stays in this tab.
        </p>
      </div>
      <nav className="footer-links" aria-label="Footer navigation">
        <div className="footer-link-group">
          <h2>EXPLORE</h2>
          <a href="#features">Features</a>
          <a href="#live-demo">Live preview</a>
          <a href="#faqs">FAQs</a>
        </div>
        <div className="footer-link-group">
          <h2>GET STARTED</h2>
          <Link href="/create">Create an invoice</Link>
          <Link href="/login">Sign in</Link>
        </div>
      </nav>
      <div className="footer-bottom">
        <span>Invoice Studio</span>
        <span>Drafts are not saved automatically.</span>
        <a href="#top">Back to top ↑</a>
      </div>
    </footer>
  );
}
