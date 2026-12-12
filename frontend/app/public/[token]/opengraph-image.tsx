import { ImageResponse } from "next/og";
import {
  fetchInvoiceForPreview,
  previewAmount,
  previewBusinessName,
  previewDueDate,
} from "../../../lib/invoice/publicShare";

export const alt = "Invoice";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invoice = await fetchInvoiceForPreview(token);
  const accent = invoice?.accentColor && /^#[0-9a-f]{6}$/i.test(invoice.accentColor) ? invoice.accentColor : "#1d4ed8";
  const business = invoice ? previewBusinessName(invoice) : "Invoice XD";
  const number = invoice?.invoiceNumber ?? "Invoice";
  const amount = invoice ? previewAmount(invoice) : "";
  const due = invoice ? previewDueDate(invoice) : "";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#f8fafc",
          borderLeft: `24px solid ${accent}`,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 30, color: "#64748b", letterSpacing: 4, textTransform: "uppercase" }}>Invoice</div>
          <div style={{ fontSize: 88, fontWeight: 700, color: "#0f172a", marginTop: 12 }}>{number}</div>
          <div style={{ fontSize: 40, color: "#334155", marginTop: 20 }}>{`from ${business}`}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex",
              fontSize: 64,
              fontWeight: 700,
              color: "#ffffff",
              background: accent,
              padding: "16px 40px",
              borderRadius: 999,
            }}
          >
            {amount}
          </div>
          <div style={{ fontSize: 34, color: "#475569" }}>{due ? `Due ${due}` : ""}</div>
        </div>
      </div>
    ),
    size,
  );
}
