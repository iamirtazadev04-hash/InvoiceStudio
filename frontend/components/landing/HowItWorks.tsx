const steps = [
  {
    number: "01",
    title: "Choose a template",
    description:
      "Pick an invoice style that fits your business. Your choice carries into the invoice builder and preview.",
  },
  {
    number: "02",
    title: "Add your details",
    description:
      "Enter your client, line items, dates, currency, and tax. Totals update as you edit.",
  },
  {
    number: "03",
    title: "Preview and send",
    description:
      "Review the finished invoice, then download its PDF or share it through the available delivery options.",
  },
];

export default function HowItWorks() {
  return (
    <section
      className="how-it-works-section"
      id="how-it-works"
      aria-labelledby="how-it-works-title"
    >
      <header className="how-it-works-heading">
        <span>YOUR WORKFLOW</span>
        <h2 id="how-it-works-title">
          From details to <span>invoice.</span>
        </h2>
        <p>Everything you need to prepare and share a polished invoice.</p>
      </header>
      <div className="how-it-works-grid">
        {steps.map((step) => (
          <article className="how-it-works-card" key={step.number}>
            <span className="how-it-works-number">{step.number}</span>
            <h3>{step.title}</h3>
            <p>{step.description}</p>
          </article>
        ))}
      </div>
      <a className="how-it-works-link" href="/create?template=executive">
        Create an invoice <span aria-hidden="true">→</span>
      </a>
    </section>
  );
}
