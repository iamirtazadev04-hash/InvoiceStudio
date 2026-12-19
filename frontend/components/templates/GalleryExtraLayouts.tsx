import type { ComponentType } from "react";
import type { FixedGalleryLayout } from "../../lib/invoice/galleryTemplates";
import type { GalleryInvoiceData } from "./GalleryInvoicePreview";
import styles from "./GalleryInvoicePreview.module.css";

type Item = GalleryInvoiceData["items"][number];

interface ExtraLayoutProps {
  data: GalleryInvoiceData;
  items: Item[];
  showParties: boolean;
  showSummary: boolean;
  /** Position of the first item on this page within the whole invoice. */
  startIndex: number;
}

/** The sub-line under an item: its detail, or the quantity and rate when it is not a single unit. */
function subLine(item: Item): string | undefined {
  if (item.detail) return item.detail;
  if (item.quantity && item.quantity !== "1" && item.quantity !== "—") return `${item.quantity} × ${item.rate}`;
  return undefined;
}

function addressLine(text: string): string {
  return text.split("\n").map((line) => line.trim()).filter(Boolean).join(", ");
}

function Logo({ data }: { data: GalleryInvoiceData }) {
  return data.logoUrl ? <img className={styles.xLogo} src={data.logoUrl} alt="" /> : null;
}

function Closing({ data, className }: { data: GalleryInvoiceData; className: string }) {
  const lines = [data.terms, data.notes].filter((line) => line && line.trim());
  if (lines.length === 0) return null;
  // Pinned to the bottom of the page, whatever the length of the invoice above it.
  return (
    <div className={`${styles.pinFoot} ${styles.pinRow}`}>
      <div className={className}>{lines.map((line) => <div key={line}>{line}</div>)}</div>
    </div>
  );
}

function Totals({ data, totalsClass, dueClass, dueLabel }: {
  data: GalleryInvoiceData;
  totalsClass: string;
  dueClass: string;
  dueLabel: string;
}) {
  return (
    <>
      <div className={totalsClass}>
        {data.totals.map((row) => (
          <div key={row.label}><span>{row.label}</span><span>{row.value}</span></div>
        ))}
      </div>
      <div className={dueClass}><span>{dueLabel}</span><b>{data.totalDue}</b></div>
    </>
  );
}

function Ochre({ data, items, showParties, showSummary }: ExtraLayoutProps) {
  return (
    <>
      <div className={styles.ochHead}>
        <div>
          <Logo data={data} />
          <b>{data.senderName.toUpperCase()}</b>
          {data.senderLine ? <small>{data.senderLine}</small> : null}
          <div className={styles.ochNo}>NO. {data.invoiceNumber}</div>
        </div>
        <h2>INVOICE</h2>
      </div>
      <div className={styles.ochBody}>
        {showParties ? (
          <div className={styles.ochRow}>
            <div className={styles.ochClient}>
              <div className={styles.ochLbl}>BILL TO</div>
              <b>{data.clientName}</b>
              <small>{addressLine(data.clientAddress)}</small>
            </div>
            <div className={styles.ochDate}><div className={styles.ochLbl}>DATE</div><b>{data.issued}</b></div>
          </div>
        ) : null}
        {items.length > 0 || !showSummary ? (
          <table className={styles.ochTable}>
            <thead><tr><th>ACCOUNT / DESCRIPTION</th><th className={styles.xRight}>DEBIT</th></tr></thead>
            <tbody data-gallery-body="true">
              {items.map((item) => (
                <tr key={item.id} data-gallery-row="true">
                  <td><span className={styles.xIn}>{item.description}</span>{subLine(item) ? <small>{subLine(item)}</small> : null}</td>
                  <td className={styles.xRight}><span className={styles.xIn}>{item.amount}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {showSummary ? (
          <>
            <Totals data={data} totalsClass={styles.ochTotals} dueClass={styles.ochDue} dueLabel="BALANCE DUE" />
            <Closing data={data} className={styles.ochFoot} />
          </>
        ) : null}
      </div>
    </>
  );
}

function Indigo({ data, items, showParties, showSummary }: ExtraLayoutProps) {
  return (
    <>
      <div className={styles.indHero}>
        <div className={styles.indCurve} />
        <Logo data={data} />
        <div className={styles.indCo}>{data.senderName.toUpperCase()}</div>
        {data.senderLine ? <div className={styles.indSub}>{data.senderLine}</div> : null}
        <h2>INVOICE</h2>
        <div className={styles.indMeta}><span>{data.invoiceNumber}</span><span>{data.issued.toUpperCase()}</span></div>
      </div>
      <div className={styles.indBody}>
        {showParties ? (
          <div className={styles.indClient}>
            <div className={styles.indLbl}>BILLED TO</div>
            <b>{data.clientName}</b>
            <small>{addressLine(data.clientAddress)}</small>
          </div>
        ) : null}
        {items.length > 0 || !showSummary ? (
          <>
            <div className={styles.indScope}><span>SCOPE OF WORK</span><span>INVESTMENT</span></div>
            <div data-gallery-body="true">
              {items.map((item) => (
                <div key={item.id} className={styles.indItem} data-gallery-row="true">
                  <div className={styles.indDesc}>
                    <span className={styles.xIn}>{item.description}</span>
                    {subLine(item) ? <small>{subLine(item)}</small> : null}
                  </div>
                  <span className={`${styles.xIn} ${styles.indAmt}`}>{item.amount}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}
        {showSummary ? (
          <>
            <Totals data={data} totalsClass={styles.indTotals} dueClass={styles.indDue} dueLabel="DUE" />
            <Closing data={data} className={styles.indFoot} />
          </>
        ) : null}
      </div>
    </>
  );
}

function Blueprint({ data, items, showParties, showSummary }: ExtraLayoutProps) {
  return (
    <div className={styles.bluSheet}>
      <div className={styles.bluTop}>
        <div>
          <Logo data={data} />
          <b>{data.senderName.toUpperCase()}</b>
          {data.senderLine ? <small>{data.senderLine}</small> : null}
        </div>
        <h2>INVOICE</h2>
      </div>
      {showParties ? (
        <>
          <div className={styles.bluBoxes}>
            <div className={styles.bluBox}><div className={styles.bluLbl}>INVOICE NO.</div><b>{data.invoiceNumber}</b></div>
            <div className={styles.bluBox}><div className={styles.bluLbl}>ISSUED</div><b className={styles.xPlain}>{data.issued}</b></div>
            <div className={styles.bluBox}><div className={styles.bluLbl}>DUE</div><b className={styles.xPlain}>{data.due}</b></div>
          </div>
          <div className={styles.bluClient}>
            <div className={styles.bluLbl}>CLIENT</div>
            <b>{data.clientName}</b>
            <small>{addressLine(data.clientAddress)}</small>
          </div>
        </>
      ) : null}
      {items.length > 0 || !showSummary ? (
        <table className={styles.bluTable}>
          <thead><tr><th>DESCRIPTION</th><th className={styles.xRight}>TOTAL</th></tr></thead>
          <tbody data-gallery-body="true">
            {items.map((item) => (
              <tr key={item.id} data-gallery-row="true">
                <td><span className={styles.xIn}>{item.description}</span>{subLine(item) ? <small>{subLine(item)}</small> : null}</td>
                <td className={styles.xRight}><span className={styles.xIn}>{item.amount}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {showSummary ? (
        <>
          <Totals data={data} totalsClass={styles.bluTotals} dueClass={styles.bluDue} dueLabel="TOTAL DUE" />
          <Closing data={data} className={styles.bluFoot} />
        </>
      ) : null}
    </div>
  );
}

function Rose({ data, items, showParties, showSummary, startIndex }: ExtraLayoutProps) {
  return (
    <>
      <div className={styles.rosHead}>
        <div className={styles.rosCircle} />
        <Logo data={data} />
        <div className={styles.rosCo}>{data.senderName.toUpperCase()}</div>
        {data.senderLine ? <div className={styles.rosSub}>{data.senderLine}</div> : null}
        <div className={styles.rosInv}>INVOICE / {data.invoiceNumber}</div>
      </div>
      <div className={styles.rosBody}>
        {showParties ? (
          <div className={styles.rosCards}>
            <div className={`${styles.rosCard} ${styles.rosCardBill}`}>
              <div className={styles.rosLbl}>BILLED TO</div>
              <b>{data.clientName}</b>
              <small>{addressLine(data.clientAddress)}</small>
            </div>
            <div className={`${styles.rosCard} ${styles.rosCardDate}`}>
              <div className={`${styles.rosLbl} ${styles.rosLblMuted}`}>ISSUED</div>
              <b className={styles.xPlain}>{data.issued}</b>
              <div className={styles.rosDueTag}>DUE {data.due.toUpperCase()}</div>
            </div>
          </div>
        ) : null}
        {items.length > 0 || !showSummary ? (
          <>
            <div className={styles.rosSection}>PROJECT BREAKDOWN</div>
            <div data-gallery-body="true">
              {items.map((item, index) => (
                <div key={item.id} className={styles.rosItem} data-gallery-row="true">
                  <span className={styles.rosNum}>{String(startIndex + index + 1).padStart(2, "0")}</span>
                  <div className={styles.rosDesc}>
                    <span className={`${styles.xIn} ${styles.rosName}`}>{item.description}</span>
                    {subLine(item) ? <small>{subLine(item)}</small> : null}
                  </div>
                  <span className={`${styles.xIn} ${styles.rosAmt}`}>{item.amount}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}
        {showSummary ? (
          <>
            <Totals data={data} totalsClass={styles.rosTotals} dueClass={styles.rosDue} dueLabel="TOTAL DUE" />
            <Closing data={data} className={styles.rosFoot} />
          </>
        ) : null}
      </div>
    </>
  );
}

function Lime({ data, items, showParties, showSummary }: ExtraLayoutProps) {
  return (
    <>
      <div className={styles.limHero}>
        <Logo data={data} />
        <div className={styles.limCo}>{data.senderName.toUpperCase()}</div>
        {data.senderLine ? <div className={styles.limSub}>{data.senderLine}</div> : null}
        <h2>INVOICE</h2>
        <div className={styles.limNo}>{data.invoiceNumber}</div>
        <div className={styles.limSlash} />
      </div>
      <div className={styles.limBody}>
        {showParties ? (
          <div className={styles.limMeta}>
            <div>
              <div className={styles.limLbl}>CLIENT</div>
              <b>{data.clientName}</b>
              <small>{addressLine(data.clientAddress)}</small>
            </div>
            <div className={styles.limRight}>
              <div className={styles.limLbl}>PAYMENT DUE</div>
              <b>{data.due}</b>
              <small>Invoice · {data.issued}</small>
            </div>
          </div>
        ) : null}
        {items.length > 0 || !showSummary ? (
          <table className={styles.limTable}>
            <thead><tr><th>WORK COMPLETED</th><th className={styles.xRight}>AMOUNT</th></tr></thead>
            <tbody data-gallery-body="true">
              {items.map((item) => (
                <tr key={item.id} data-gallery-row="true">
                  <td><span className={styles.xIn}>{item.description}</span>{subLine(item) ? <small>{subLine(item)}</small> : null}</td>
                  <td className={styles.xRight}><span className={styles.xIn}>{item.amount}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {showSummary ? (
          <>
            <Totals data={data} totalsClass={styles.limTotals} dueClass={styles.limDue} dueLabel="TOTAL DUE" />
            <Closing data={data} className={styles.limFoot} />
          </>
        ) : null}
      </div>
    </>
  );
}

function Sub({ item, className }: { item: Item; className: string }) {
  const text = subLine(item);
  return text ? <small className={className}>{text}</small> : null;
}

function Teal({ data, items, showParties, showSummary, startIndex }: ExtraLayoutProps) {
  return (
    <div className={styles.teaSheet}>
      <div className={styles.teaHero}>
        <div className={styles.teaPill}># {data.invoiceNumber}</div>
        <Logo data={data} />
        <div className={styles.teaCo}>{data.senderName.toUpperCase()}</div>
        {data.senderLine ? <div className={styles.teaSub}>{data.senderLine}</div> : null}
        <h2>INVOICE</h2>
        <div className={styles.teaWave} />
      </div>
      <div className={styles.teaBody}>
        {showParties ? (
          <div className={styles.teaMeta}>
            <div>
              <div className={styles.teaLbl}>CLIENT</div>
              <b>{data.clientName}</b>
              <small>{addressLine(data.clientAddress)}</small>
            </div>
            <div className={styles.teaRight}>
              <div className={styles.teaLbl}>PAYMENT DUE</div>
              <div className={styles.teaDate}>{data.due}</div>
            </div>
          </div>
        ) : null}
        {items.length > 0 || !showSummary ? (
          <>
            <div className={styles.teaThead}><span>SERVICE</span><span>AMOUNT</span></div>
            <div data-gallery-body="true">
              {items.map((item, index) => (
                <div
                  key={item.id}
                  className={`${styles.teaItem}${(startIndex + index) % 2 === 1 ? ` ${styles.teaAlt}` : ""}`}
                  data-gallery-row="true"
                >
                  <span>{item.description}<Sub item={item} className={styles.teaItemSub} /></span>
                  <span>{item.amount}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}
        {showSummary ? (
          <>
            <Totals data={data} totalsClass={styles.teaSums} dueClass={styles.teaDue} dueLabel="TOTAL DUE" />
            <Closing data={data} className={styles.teaFoot} />
          </>
        ) : null}
      </div>
    </div>
  );
}

function Violet({ data, items, showParties, showSummary }: ExtraLayoutProps) {
  return (
    <>
      <div className={styles.vioHead}>
        <div>
          <Logo data={data} />
          <b>{data.senderName.toUpperCase()}</b>
          {data.senderLine ? <small>{data.senderLine}</small> : null}
        </div>
        <div className={styles.vioNo}>{data.invoiceNumber}</div>
      </div>
      <div className={styles.vioBody}>
        <div className={styles.vioTitleRow}>
          <h2>INVOICE</h2>
          <div className={styles.vioDates}>ISSUED {data.issued.toUpperCase()}<br />DUE {data.due.toUpperCase()}</div>
        </div>
        {showParties ? (
          <div className={styles.vioBill}>
            <div>
              <div className={styles.vioLbl}>BILL TO</div>
              <b>{data.clientName}</b>
            </div>
            <div className={styles.vioPlace}>{addressLine(data.clientAddress)}</div>
          </div>
        ) : null}
        {items.length > 0 || !showSummary ? (
          <>
            <div className={styles.vioRow}><span>DESCRIPTION</span><span>TOTAL</span></div>
            <div data-gallery-body="true">
              {items.map((item) => (
                <div key={item.id} className={styles.vioItem} data-gallery-row="true">
                  <span>{item.description}<Sub item={item} className={styles.vioItemSub} /></span>
                  <span>{item.amount}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}
        {showSummary ? (
          <>
            <Totals data={data} totalsClass={styles.vioSums} dueClass={styles.vioDue} dueLabel="DUE" />
            <Closing data={data} className={styles.vioFoot} />
          </>
        ) : null}
      </div>
    </>
  );
}

function Midnight({ data, items, showParties, showSummary }: ExtraLayoutProps) {
  return (
    <div className={styles.midSheet}>
      <div className={styles.midBrand}>
        {data.logoUrl
          ? <img className={styles.midLogo} src={data.logoUrl} alt="" />
          : <div className={styles.midCheck}>✓</div>}
        <div>
          <b>{data.senderName.toUpperCase()}</b>
          {data.senderLine ? <small>{data.senderLine}</small> : null}
        </div>
      </div>
      <div className={styles.midNum}>INVOICE / {data.invoiceNumber}</div>
      {showParties ? (
        <div className={styles.midMeta}>
          <div>
            Billed to
            <b>{data.clientName}</b>
          </div>
          <div className={styles.midRight}>
            <span className={styles.midIssued}>ISSUED</span><br />{data.issued}
          </div>
        </div>
      ) : null}
      {items.length > 0 || !showSummary ? (
        <>
          <div className={styles.midThead}><span>ITEM</span><span>AMOUNT</span></div>
          <div data-gallery-body="true">
            {items.map((item) => (
              <div key={item.id} className={styles.midItem} data-gallery-row="true">
                <div>{item.description}<Sub item={item} className={styles.midItemSub} /></div>
                <span>{item.amount}</span>
              </div>
            ))}
          </div>
        </>
      ) : null}
      {showSummary ? (
        <>
          <div className={styles.midSums}>
            {data.totals.map((row) => (
              <div key={row.label}><span>{row.label}</span><span>{row.value}</span></div>
            ))}
          </div>
          <div className={styles.midDue}>
            <div className={styles.midDueLbl}>TOTAL DUE</div>
            <b>{data.totalDue}</b>
          </div>
          <Closing data={data} className={styles.midPay} />
        </>
      ) : null}
    </div>
  );
}

function Sunset({ data, items, showParties, showSummary }: ExtraLayoutProps) {
  return (
    <>
      <div className={styles.sunHero}>
        <Logo data={data} />
        <div className={styles.sunCo}>{data.senderName.toUpperCase()}</div>
        {data.senderLine ? <div className={styles.sunSub}>{data.senderLine}</div> : null}
        <div className={styles.sunRowH}>
          <h2>INVOICE</h2>
          <div className={styles.sunNo}>NO. {data.invoiceNumber}</div>
        </div>
        <div className={styles.sunWave} />
      </div>
      <div className={styles.sunBody}>
        {showParties ? (
          <div className={styles.sunMeta}>
            <div>
              <div className={styles.sunLbl}>PREPARED FOR</div>
              <b>{data.clientName}</b>
              <small>{addressLine(data.clientAddress)}</small>
            </div>
            <div className={styles.sunRight}>
              <div className={styles.sunLbl}>DUE DATE</div>
              <div className={styles.sunDate}>{data.due}</div>
            </div>
          </div>
        ) : null}
        {items.length > 0 || !showSummary ? (
          <>
            <div className={styles.sunPd}><span>PROJECT DETAILS</span><span>AMOUNT</span></div>
            <div data-gallery-body="true">
              {items.map((item) => (
                <div key={item.id} className={styles.sunItem} data-gallery-row="true">
                  <span>{item.description}<Sub item={item} className={styles.sunItemSub} /></span>
                  <span>{item.amount}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}
        {showSummary ? (
          <>
            <Totals data={data} totalsClass={styles.sunSums} dueClass={styles.sunTotal} dueLabel="TOTAL" />
            <Closing data={data} className={styles.sunFoot} />
          </>
        ) : null}
      </div>
    </>
  );
}

function Beige({ data, items, showParties, showSummary }: ExtraLayoutProps) {
  const closing = [data.terms, data.notes].filter((line) => line && line.trim());
  return (
    <div className={styles.begFrame}>
      <div className={styles.begMono}>
        {data.logoUrl
          ? <img className={styles.begLogo} src={data.logoUrl} alt="" />
          : <div className={styles.begSeal}>{data.senderName.trim().slice(0, 2).toUpperCase()}</div>}
        <div className={styles.begCo}>{data.senderName}</div>
      </div>
      <div className={styles.begRule} />
      <h2>INVOICE</h2>
      <div className={styles.begNo}>NO. {data.invoiceNumber}</div>
      {showParties ? (
        <div className={styles.begMeta}>
          <div>
            <div className={styles.begLbl}>BILLED TO</div>
            <b>{data.clientName}</b>
            <small>{addressLine(data.clientAddress)}</small>
          </div>
          <div className={styles.begRight}>
            <div className={styles.begLbl}>DATE</div>
            <b>{data.issued}</b>
            <small>Due {data.due}</small>
          </div>
        </div>
      ) : null}
      {items.length > 0 || !showSummary ? (
        <>
          <div className={styles.begRow}><span>DESCRIPTION</span><span>AMOUNT</span></div>
          <div data-gallery-body="true">
            {items.map((item) => (
              <div key={item.id} className={styles.begItem} data-gallery-row="true">
                <span>{item.description}<Sub item={item} className={styles.begItemSub} /></span>
                <span>{item.amount}</span>
              </div>
            ))}
          </div>
        </>
      ) : null}
      {showSummary ? (
        <>
          <div className={styles.begSums}>
            {data.totals.map((row) => (
              <div key={row.label}><span>{row.label}</span><span>{row.value}</span></div>
            ))}
          </div>
          <div className={styles.begTotal}>
            <span className={styles.begLbl}>TOTAL</span>
            <b>{data.totalDue}</b>
          </div>
          <div className={styles.pinFoot}>
            <div className={styles.begThanks}>
              {(closing.length > 0 ? closing : ["Thank you for your business."]).map((line) => <div key={line}>{line}</div>)}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

function Terracotta({ data, items, showParties, showSummary }: ExtraLayoutProps) {
  return (
    <div className={styles.terSheet}>
      <div className={styles.terHero}>
        <div className={styles.terCircle} />
        <Logo data={data} />
        <div className={styles.terCo}>{data.senderName.toUpperCase()}</div>
        {data.senderLine ? <div className={styles.terSub}>{data.senderLine}</div> : null}
        <div className={styles.terRowH}>
          <h2>INVOICE</h2>
          <div className={styles.terNo}>NO. {data.invoiceNumber}</div>
        </div>
        <div className={styles.terWave} />
      </div>
      <div className={styles.terBody}>
        {showParties ? (
          <div className={styles.terMeta}>
            <div>
              <div className={styles.terLbl}>BILL TO</div>
              <b>{data.clientName}</b>
              <small>{addressLine(data.clientAddress)}</small>
            </div>
            <div className={styles.terRight}>
              <div className={styles.terLbl}>ISSUED</div>
              <b>{data.issued}</b>
              <small>Due {data.due}</small>
            </div>
          </div>
        ) : null}
        {items.length > 0 || !showSummary ? (
          <>
            <div className={styles.terThead}><span>PROJECT</span><span>FEE</span></div>
            <div data-gallery-body="true">
              {items.map((item) => (
                <div key={item.id} className={styles.terItem} data-gallery-row="true">
                  <span>{item.description}<Sub item={item} className={styles.terItemSub} /></span>
                  <span>{item.amount}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}
        {showSummary ? (
          <>
            <div className={styles.terSums}>
              {data.totals.map((row) => (
                <div key={row.label}><span>{row.label}</span><span>{row.value}</span></div>
              ))}
            </div>
            <div className={styles.terDue}>
              <div className={styles.terDueLbl}>TOTAL DUE</div>
              <b>{data.totalDue}</b>
            </div>
            <Closing data={data} className={styles.terThanks} />
          </>
        ) : null}
      </div>
    </div>
  );
}

function Forest({ data, items, showParties, showSummary }: ExtraLayoutProps) {
  const [first, ...rest] = data.senderName.trim().split(/\s+/);
  const addressLines = data.senderAddress.split("\n").map((line) => line.trim()).filter(Boolean);
  return (
    <>
      <div className={styles.forSide}>
        {data.logoUrl
          ? <img className={styles.forLogoImg} src={data.logoUrl} alt="" />
          : <div className={styles.forLogo}>{data.logoInitial}</div>}
        <div className={styles.forName}>{(first ?? "").toUpperCase()}</div>
        {rest.length > 0 ? <div className={styles.forSm}>{rest.join(" ").toUpperCase()}</div> : null}
        <div className={styles.forRule} />
        <div className={styles.forLbl}>FROM</div>
        <p>{data.senderName}</p>
        {data.senderLine ? <p>{data.senderLine}</p> : null}
        <div className={styles.forFoot}>
          {addressLines.map((line) => <div key={line}>{line}</div>)}
          {addressLines.length > 0 ? <br /> : null}
          Thank you!
        </div>
      </div>
      <div className={styles.forMain}>
        <div className={styles.forHead}>
          <h2>INVOICE</h2>
          <div className={styles.forNo}>{data.invoiceNumber}</div>
        </div>
        <div className={styles.forDate}>{data.issued}</div>
        {showParties ? (
          <div className={styles.forBilled}>
            <div className={`${styles.forLbl} ${styles.forLblDark}`}>BILLED TO</div>
            <b>{data.clientName}</b>
            <small>{addressLine(data.clientAddress)}</small>
          </div>
        ) : null}
        {items.length > 0 || !showSummary ? (
          <>
            <div className={styles.forRow}><span>DESCRIPTION</span><span>AMOUNT</span></div>
            <div data-gallery-body="true">
              {items.map((item) => (
                <div key={item.id} className={styles.forItem} data-gallery-row="true">
                  <span>{item.description}<Sub item={item} className={styles.forItemSub} /></span>
                  <span>{item.amount}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}
        {showSummary ? (
          <>
            <div className={styles.forSums}>
              {data.totals.map((row) => (
                <div key={row.label}><span>{row.label}</span><span>{row.value}</span></div>
              ))}
            </div>
            <div className={styles.forDue}>
              <div className={styles.forDueLbl}>TOTAL DUE</div>
              <b>{data.totalDue}</b>
            </div>
            <Closing data={data} className={styles.forPay} />
          </>
        ) : null}
      </div>
    </>
  );
}

function Charcoal({ data, items, showParties, showSummary }: ExtraLayoutProps) {
  return (
    <>
      <div className={styles.chaHead}>
        <Logo data={data} />
        <div className={styles.chaCo}>{data.senderName.toUpperCase()}</div>
        {data.senderLine ? <div className={styles.chaSub}>{data.senderLine}</div> : null}
        <div className={styles.chaTitleRow}>
          <h2>INVOICE</h2>
          <div>
            <div className={styles.chaNo}>NO. {data.invoiceNumber}</div>
            <div className={styles.chaDate}>{data.issued} · Due {data.due}</div>
          </div>
        </div>
      </div>
      <div className={styles.chaBody}>
        {showParties ? (
          <div className={styles.chaPrep}>
            <div className={styles.chaLbl}>PREPARED FOR</div>
            <b>{data.clientName}</b>
            <small>{addressLine(data.clientAddress)}</small>
          </div>
        ) : null}
        {items.length > 0 || !showSummary ? (
          <>
            <div className={styles.chaRow}><span>SERVICE</span><span>AMOUNT</span></div>
            <div data-gallery-body="true">
              {items.map((item) => (
                <div key={item.id} className={styles.chaItem} data-gallery-row="true">
                  <div><b>{item.description}</b>{subLine(item) ? <small>{subLine(item)}</small> : null}</div>
                  <span>{item.amount}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}
        {showSummary ? (
          <>
            <div className={styles.chaSums}>
              {data.totals.map((row) => (
                <div key={row.label}><span>{row.label}</span><span>{row.value}</span></div>
              ))}
            </div>
            <div className={styles.chaTotal}><span>TOTAL</span><span>{data.totalDue}</span></div>
            <Closing data={data} className={styles.chaFoot} />
          </>
        ) : null}
      </div>
    </>
  );
}

function Blue({ data, items, showParties, showSummary }: ExtraLayoutProps) {
  return (
    <div className={styles.bmSheet}>
      <div className={styles.bmTop}>
        <div>
          <Logo data={data} />
          <b>{data.senderName.toUpperCase()}</b>
          {data.senderLine ? <small>{data.senderLine}</small> : null}
        </div>
        <h2>INVOICE</h2>
      </div>
      {showParties ? (
        <div className={styles.bmMeta}>
          <div>
            <div className={styles.bmLabel}>BILL TO</div>
            <div><strong>{data.clientName}</strong></div>
            <div className={styles.bmMuted}>{data.clientAddress.split("\n").map((line) => line.trim()).filter(Boolean).join(" · ")}</div>
          </div>
          <div className={styles.bmRight}>
            <div className={`${styles.bmLabel} ${styles.bmLabelRight}`}>INVOICE DETAILS</div>
            No. <strong>{data.invoiceNumber}</strong><br />
            Issued · {data.issued}<br />
            Due · {data.due}
          </div>
        </div>
      ) : null}
      {items.length > 0 || !showSummary ? (
        <table className={styles.bmTable}>
          <thead><tr><th>DESCRIPTION</th><th className={styles.xRight}>QTY</th><th className={styles.xRight}>AMOUNT</th><th /></tr></thead>
          <tbody data-gallery-body="true">
            {items.map((item) => (
              <tr key={item.id} data-gallery-row="true">
                <td><span className={styles.bmCell}>{item.description}</span>{item.detail ? <small>{item.detail}</small> : null}</td>
                <td className={styles.xRight}><span className={`${styles.bmCell} ${styles.bmNum}`}>{item.quantity}</span></td>
                <td className={styles.xRight}><span className={`${styles.bmCell} ${styles.bmNum}`}>{item.amount}</span></td>
                <td />
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {showSummary ? (
        <>
          <div className={styles.bmTotals}>
            {data.totals.map((row) => (
              <div key={row.label}><span>{row.label}</span><span>{row.value}</span></div>
            ))}
            <div className={styles.bmGrand}><span>TOTAL</span><span>{data.totalDue}</span></div>
          </div>
          <div className={styles.pinFoot}>
            {data.terms ? <div className={styles.bmTerms}>{data.terms}</div> : null}
            <div className={styles.bmThanks}>{data.notes || "Thank you for your business."}</div>
          </div>
        </>
      ) : null}
    </div>
  );
}

const RENDERERS: Record<FixedGalleryLayout, ComponentType<ExtraLayoutProps>> = {
  ochre: Ochre,
  indigo: Indigo,
  blueprint: Blueprint,
  rose: Rose,
  lime: Lime,
  teal: Teal,
  violet: Violet,
  midnight: Midnight,
  sunset: Sunset,
  beige: Beige,
  terracotta: Terracotta,
  forest: Forest,
  charcoal: Charcoal,
  blue: Blue,
};

export function ExtraLayoutContent({ layout, ...props }: ExtraLayoutProps & { layout: FixedGalleryLayout }) {
  const Renderer = RENDERERS[layout];
  return <Renderer {...props} />;
}
