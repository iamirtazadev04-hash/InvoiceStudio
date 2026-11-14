export default function Footer() {
  return (
    <footer className="landing-footer" id="about">
      <img
        className="footer-divider"
        src="/figma/footer-divider.svg"
        width="1200"
        height="1"
        alt=""
      />
      <div className="footer-brand">
        <a className="footer-logo" href="#top">
          Invoice Studio
        </a>
        <p className="footer-description">
          Simple invoicing. Smarter sending.
          <br />
          Create polished, accurate invoices in seconds and send them wherever
          your clients are.
        </p>
        <div className="footer-newsletter" role="group" aria-label="Email signup">
          <img
            className="footer-email-icon"
            src="/figma/footer-email.svg"
            width="18"
            height="18"
            alt=""
          />
          <input
            id="footer-email"
            type="email"
            aria-label="Email address for product updates"
            placeholder="Enter your email address"
          />
          <button type="button" aria-label="Sign up for product updates">
            <span className="footer-arrow-icon">
              <img src="/figma/footer-arrow-right.svg" alt="" />
            </span>
          </button>
        </div>
      </div>
      <nav className="footer-links" aria-label="Footer navigation">
        <div className="footer-link-group">
          <h2>COMPANY</h2>
          <ul>
            <li><a href="#top">Home</a></li>
            <li><a href="#about">About us</a></li>
            <li><a href="#features">Features</a></li>
            <li><a href="#templates">Templates</a></li>
          </ul>
        </div>
        <div className="footer-link-group">
          <h2>SUPPORT</h2>
          <ul>
            <li><a href="#faqs">FAQ</a></li>
            <li><a href="/create?template=executive">Create an invoice</a></li>
          </ul>
        </div>
        <div className="footer-link-group footer-social-group">
          <h2>SOCIAL</h2>
          <div className="footer-social-links" aria-label="Social media">
            <a
              className="footer-social-link is-x"
              href="https://x.com/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="X (Twitter)"
            >
              <span className="footer-social-icon" aria-hidden="true" />
            </a>
            <a
              className="footer-social-link is-facebook"
              href="https://facebook.com/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
            >
              <span className="footer-social-icon" aria-hidden="true" />
            </a>
            <a
              className="footer-social-link is-instagram"
              href="https://instagram.com/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
            >
              <span className="footer-social-icon" aria-hidden="true" />
            </a>
            <a
              className="footer-social-link is-linkedin"
              href="https://linkedin.com/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn"
            >
              <span className="footer-social-icon" aria-hidden="true" />
            </a>
          </div>
        </div>
      </nav>
    </footer>
  );
}
