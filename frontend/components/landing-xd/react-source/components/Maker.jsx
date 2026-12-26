import { formatMoney, shareLinks, sums } from '../lib/invoice';
import Footer from './Footer';
import InvoiceForm from './InvoiceForm';
import useSeen from './useSeen';

export default function Maker({ form, invoice, template, onChange, onTemplate, onPdf, onShare }) {
  const [ref, seen] = useSeen();
  const links = shareLinks(invoice);
  const total = formatMoney(sums(invoice).t, invoice.currency);

  return (
    <section id="range" ref={ref} className={seen}>
      <div>
        <h2 className="disp lines">
          <span>
            <b>Now make it yours</b>
          </span>
        </h2>
        <InvoiceForm form={form} template={template} onChange={onChange} onTemplate={onTemplate} />
      </div>
      <div className="out">
        <div className="glow" />
        <div id="sheet">
          <canvas id="live" role="img" aria-label={`Invoice from ${invoice.business} to ${invoice.client}, total due ${total}`} />
        </div>
        <div className="act3">
          <button type="button" id="pdf" onClick={onPdf}>
            Save PDF
          </button>
          <a id="wa" target="_blank" rel="noopener" href={links.whatsapp} onClick={onShare}>
            WhatsApp
          </a>
          <a id="mail" href={links.email} onClick={onShare}>
            Email
          </a>
        </div>
      </div>
      <Footer />
    </section>
  );
}
