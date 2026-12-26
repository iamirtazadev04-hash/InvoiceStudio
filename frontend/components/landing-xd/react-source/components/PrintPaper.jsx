import { createPortal } from 'react-dom';
import { F } from '../data/templates';
import { NUMBER, due, formatMoney, sums } from '../lib/invoice';

function Paper({ invoice, template }) {
  const money = (n) => formatMoney(n, invoice.currency);
  const s = sums(invoice);
  return (
    <div className={`pp p-${F[template].id}`}>
      <div className="hd">
        <i className="art" />
        <b className="bz">{invoice.business}</b>
        <strong className="tt">INVOICE</strong>
        <span className="no">{NUMBER}</span>
      </div>
      <div className="bd">
        <div className="two">
          <div>
            <div className="k">Billed to</div>
            <b>{invoice.client}</b>
          </div>
          <div className="r">
            <div className="k">Due</div>
            <b>{due}</b>
          </div>
        </div>
        <div className="th">
          <span>Description</span>
          <span>Amount</span>
        </div>
        {invoice.items.map(([description, quantity, price], i) => (
          <div className="rw" key={i}>
            <span>
              {description || 'Item'}
              <small>{`${+quantity || 0} × ${money(+price || 0)}`}</small>
            </span>
            <b>{money((+quantity || 0) * (+price || 0))}</b>
          </div>
        ))}
        <div className="sm">
          <div>
            <span>Subtotal</span>
            <span>{money(s.s)}</span>
          </div>
          <div>
            <span>{`Tax (${invoice.tax}%)`}</span>
            <span>{money(s.x)}</span>
          </div>
        </div>
        <div className="tot">
          <span>Total due</span>
          <b>{money(s.t)}</b>
        </div>
      </div>
      <div className="ft">
        <span>Pay within 14 days by bank transfer.</span>
        <span>We appreciate your business.</span>
      </div>
    </div>
  );
}

/* Real text, so the PDF prints as vectors. Must be a direct child of <body>: the print CSS hides every other one. */
export default function PrintPaper({ job }) {
  return createPortal(<div id="print">{job && <Paper {...job} />}</div>, document.body);
}
