const FEATURES = ["Live invoice preview", "Print-ready PDF", "Track payments"];

const LINES = [
  { label: "Brand identity design", amount: "$1,200.00" },
  { label: "Website UI kit", amount: "$850.00" },
  { label: "Monthly retainer", amount: "$450.00" },
];

export default function LoginHighlight() {
  return (
    <section className="login-showcase" aria-label="Invoice XD">
      <div className="login-showcase-copy">
        <span className="login-showcase-eyebrow">Invoice XD</span>
        <h2>
          Create, manage, and send invoices <em>with ease.</em>
        </h2>
        <p>
          Billing that feels effortless. Build professional invoices and share them with clients in moments.
        </p>
      </div>

      <div className="login-showcase-stage" aria-hidden="true">
        <div className="login-invoice login-invoice--back" />
        <div className="login-invoice">
          <div className="login-invoice-head">
            <div>
              <strong>Invoice</strong>
              <small>#INV-0042</small>
            </div>
            <span className="login-invoice-badge">Paid</span>
          </div>
          <ul>
            {LINES.map((line) => (
              <li key={line.label}>
                <span>{line.label}</span>
                <b>{line.amount}</b>
              </li>
            ))}
          </ul>
          <div className="login-invoice-total">
            <span>Total</span>
            <b>$2,500.00</b>
          </div>
        </div>
      </div>

      <ul className="login-showcase-chips">
        {FEATURES.map((feature) => (
          <li key={feature}>{feature}</li>
        ))}
      </ul>
    </section>
  );
}
