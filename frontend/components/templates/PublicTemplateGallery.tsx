"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  isInvoiceTemplateId,
  type InvoiceTemplateId,
} from "../../lib/invoice/theme";
import GalleryInvoicePreview from "./GalleryInvoicePreview";
import type { GalleryInvoiceData } from "./GalleryInvoicePreview";
import {
  GALLERY_LAYOUTS,
  LISTED_GALLERY_TEMPLATES,
  type GalleryLayout,
} from "../../lib/invoice/galleryTemplates";
import styles from "./PublicTemplateGallery.module.css";

const LAYOUTS = GALLERY_LAYOUTS;
const BRAND_COLORS = ["#2563eb", "#0b2f87", "#8b5cf6", "#059669", "#ec4899", "#f59e0b", "#dc2626", "#111827", "#c9b48a"];

type GalleryStyle = string;

interface PublicTemplate {
  id: InvoiceTemplateId;
  name: string;
  layout: GalleryLayout;
  style: GalleryStyle;
  color: string;
  primary: string;
  secondary: string;
  colorHex: string;
  font: string;
}

const TEMPLATES: PublicTemplate[] = LISTED_GALLERY_TEMPLATES.map((template) => {
  if (!isInvoiceTemplateId(template.id)) {
    throw new Error(`Unknown invoice template: ${template.id}`);
  }
  return {
    id: template.id,
    name: template.name,
    layout: template.layout,
    style: template.style,
    color: template.color,
    primary: template.primary,
    secondary: template.secondary,
    colorHex: template.hex,
    font: template.font,
  };
});

export default function PublicTemplateGallery() {
  const [style, setStyle] = useState<"All" | GalleryStyle>("All");
  const [selectedTemplate, setSelectedTemplate] = useState<PublicTemplate | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [identity, setIdentity] = useState({ name: "", email: "", company: "" });
  const [brandColor, setBrandColor] = useState("");
  const [logoUrl, setLogoUrl] = useState("");

  const previewData = useMemo<GalleryInvoiceData>(() => ({
    senderName: identity.name || "Northline Studio",
    senderLine: identity.email || "billing@northline.example",
    senderAddress: identity.company || "14 Canal Street\nLahore, Pakistan",
    logoInitial: (identity.company || identity.name || "N").trim().charAt(0).toUpperCase(),
    ...(logoUrl ? { logoUrl } : {}),
    invoiceNumber: "INV-0042", issued: "05 Dec 2026", due: "19 Dec 2026",
    clientName: "Harbor & Pine Ltd.", clientAddress: "88 Market Road\nKarachi, Pakistan",
    items: [
      { id: "brand", description: "Brand identity design", detail: "Logo, palette, usage guide", quantity: "1", rate: "$1,200.00", amount: "$1,200.00" },
      { id: "web", description: "Website layout", detail: "5 responsive pages", quantity: "5", rate: "$240.00", amount: "$1,200.00" },
      { id: "copy", description: "Copywriting", detail: "Per page", quantity: "5", rate: "$60.00", amount: "$300.00" },
    ],
    totals: [{ label: "Subtotal", value: "$2,700.00" }, { label: "Tax (5%)", value: "$135.00" }],
    totalDue: "$2,835.00", terms: "Pay within 14 days by bank transfer.", notes: "We appreciate your business.",
  }), [identity, logoUrl]);

  function updateIdentity(field: keyof typeof identity, value: string) {
    setIdentity((current) => ({ ...current, [field]: value }));
  }

  function handleLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
      event.currentTarget.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setLogoUrl(typeof reader.result === "string" ? reader.result : "");
    reader.readAsDataURL(file);
  }

  const filteredTemplates = useMemo(
    () => TEMPLATES.filter((template) => style === "All" || template.style === style),
    [style],
  );

  function openPreview(template: PublicTemplate) {
    setSelectedTemplate(template);
    dialogRef.current?.showModal();
  }

  return (
    <main className={styles.page}>
      <div className={styles.galleryCard}>
        <header className={styles.top}>
          <h1 className={styles.title}>Invoice template gallery</h1>
          <p className={styles.subtitle}>
            Every template shares one structure. A layout changes the arrangement, a theme changes color and type.
          </p>
          <section className={styles.identityPanel} aria-labelledby="identity-heading">
            <div className={styles.identityHeading}>
              <div><h2 id="identity-heading">Personalize your invoice preview</h2><p>Your details update across every template below.</p></div>
              <label className={styles.logoUpload}>
                {logoUrl ? <img src={logoUrl} alt="Uploaded logo preview" /> : <span className={styles.logoPlaceholder}>Logo</span>}
                <span>{logoUrl ? "Change logo" : "Upload logo"}</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogo} />
              </label>
            </div>
            <div className={styles.identityFields}>
              {([
                ["name", "Full name", "e.g. Sara Ahmed"], ["email", "Email address", "name@example.com"],
                ["company", "Company name", "e.g. Acme Corp"],
              ] as const).map(([field, label, placeholder]) => (
                <label className={styles.field} key={field}>{label}<input maxLength={60} value={identity[field]} placeholder={placeholder} onChange={(event) => updateIdentity(field, event.target.value)} /></label>
              ))}
            </div>
            <div className={styles.brandRow}>
              <span>Brand colour</span>
              {BRAND_COLORS.map((hex) => <button key={hex} type="button" className={styles.swatch} style={{ backgroundColor: hex }} aria-label={`Use brand colour ${hex}`} aria-pressed={brandColor === hex} onClick={() => setBrandColor(hex)} />)}
              <label className={styles.customColor}>Custom<input type="color" value={brandColor || "#2563eb"} onChange={(event) => setBrandColor(event.target.value)} /></label>
              <button type="button" className={styles.originalColor} onClick={() => setBrandColor("")}>Template colours</button>
            </div>
          </section>
          <div className={styles.filters}>
            <div className={styles.filterRow} role="group" aria-label="Filter by style">
              <span className={styles.label}>Style</span>
              {(["All", ...LAYOUTS.map((layout) => layout.style)] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={styles.chip}
                  aria-pressed={style === value}
                  onClick={() => setStyle(value)}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
          <p className={styles.count} role="status" aria-live="polite">
            {filteredTemplates.length} of {TEMPLATES.length} templates
          </p>
        </header>

        <section className={styles.templatesSection} aria-label="Invoice templates">
          {filteredTemplates.length > 0 ? (
            <div className={styles.grid}>
              {filteredTemplates.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  className={styles.card}
                  aria-label={`Preview ${template.name}`}
                  onClick={() => openPreview(template)}
                >
                  <div className={styles.thumbnail}>
                    <GalleryInvoicePreview
                      layout={template.layout}
                      primaryColor={brandColor || template.primary}
                      secondaryColor={template.secondary}
                      fontFamily={template.font}
                      decorative
                      data={previewData}
                    />
                  </div>
                  <span className={styles.meta}>
                    <span className={styles.name}>{template.name}</span>
                    <span className={styles.tag}>{template.color}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className={styles.empty} role="status">
              No templates match these filters. Clear a filter to see more.
            </p>
          )}
        </section>
      </div>

      <dialog
        ref={dialogRef}
        className={styles.modal}
        aria-labelledby="template-preview-title"
        onClose={() => setSelectedTemplate(null)}
        onCancel={(event) => {
          event.preventDefault();
          dialogRef.current?.close();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            dialogRef.current?.close();
          }
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialogRef.current?.close();
        }}
      >
        {selectedTemplate ? (
          <div className={styles.modalContent}>
            <div className={styles.modalBar}>
              <strong id="template-preview-title">{selectedTemplate.name}</strong>
              <div className={styles.modalActions}>
                <Link
                  className={styles.useTemplate}
                  href="/signup"
                >
                  Use this template
                </Link>
                <button
                  type="button"
                  className={styles.closeButton}
                  onClick={() => dialogRef.current?.close()}
                >
                  Close
                </button>
              </div>
            </div>
            <div className={styles.modalSheet}>
              <GalleryInvoicePreview
                layout={selectedTemplate.layout}
                primaryColor={brandColor || selectedTemplate.primary}
                secondaryColor={selectedTemplate.secondary}
                fontFamily={selectedTemplate.font}
                data={previewData}
              />
            </div>
          </div>
        ) : null}
      </dialog>
    </main>
  );
}
