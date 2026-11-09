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
          <label className="footer-newsletter-label" htmlFor="footer-email">
            Get product updates
          </label>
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
            <span className="footer-twitter-mask" role="img" aria-label="X">
              <img src="/figma/footer-twitter.svg" width="24" height="24" alt="" />
            </span>
            <img src="/figma/footer-facebook.svg" width="24" height="24" alt="Facebook" />
            <img src="/figma/footer-instagram.svg" width="24" height="24" alt="Instagram" />
            <img src="/figma/footer-linkedin.svg" width="24" height="24" alt="LinkedIn" />
          </div>
        </div>
      </nav>
    </footer>
  );
}
