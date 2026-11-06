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
            type="email"
            aria-label="Your email address"
            placeholder="Enter your email"
          />
          <button type="button" aria-label="Submit email">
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
            <li><a href="#templates">Listing</a></li>
            <li><a href="#create">Agents</a></li>
          </ul>
        </div>
        <div className="footer-link-group">
          <h2>SUPPORT</h2>
          <ul>
            <li><a href="#faqs">Contact us</a></li>
            <li><a href="#faqs">Help</a></li>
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
