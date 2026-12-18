"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  isInvoiceTemplateId,
  type InvoiceTemplateId,
} from "../../lib/invoice/theme";
import GalleryInvoicePreview from "./GalleryInvoicePreview";
import type { GalleryInvoiceData } from "./GalleryInvoicePreview";
import {
  GALLERY_CATEGORIES,
  LISTED_GALLERY_TEMPLATES,
  type GalleryCategory,
  type GalleryLayout,
} from "../../lib/invoice/galleryTemplates";
import { MAX_LOGO_BYTES } from "../../lib/invoice/logo";
import styles from "./PublicTemplateGallery.module.css";

const BRAND_COLORS = ["#2563eb", "#0b2f87", "#8b5cf6", "#059669", "#ec4899", "#f59e0b", "#dc2626", "#111827", "#c9b48a"];

type GalleryStyle = GalleryCategory;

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
    style: template.category,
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
  const [identity, setIdentity] = useState({ email: "", company: "" });
  const [brandColor, setBrandColor] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [logoError, setLogoError] = useState("");

  const previewData = useMemo<GalleryInvoiceData>(() => ({
    senderName: identity.company || "Northline Studio",
    senderLine: identity.email || "billing@northline.example",
    senderAddress: "14 Canal Street\nLahore, Pakistan",
    logoInitial: (identity.company || "N").trim().charAt(0).toUpperCase(),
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
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      event.currentTarget.value = "";
      setLogoError("Choose a PNG, JPG or WebP image.");
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      event.currentTarget.value = "";
      setLogoError("That logo is over 5 MB. Choose a smaller file.");
      return;
    }
    setLogoError("");
    const reader = new FileReader();
    reader.onload = () => setLogoUrl(typeof reader.result === "string" ? reader.result : "");
    reader.readAsDataURL(file);
  }

  const filteredTemplates = useMemo(
    () => TEMPLATES.filter((template) => style === "All" || template.style === style),
    [style],
  );

  // One scrollbar while the preview is open: lock the page behind the dialog so only the dialog scrolls.
  useEffect(() => {
    if (!selectedTemplate) return;
    const root = document.documentElement;
    const previous = { overflow: root.style.overflow, gutter: root.style.scrollbarGutter };
    root.style.overflow = "hidden";
    root.style.scrollbarGutter = "auto";
    return () => {
      root.style.overflow = previous.overflow;
      root.style.scrollbarGutter = previous.gutter;
    };
  }, [selectedTemplate]);

  // A mouse click leaves focus on the card's button; when the dialog closes, drop it so the card returns to rest.
  const openedByPointer = useRef(false);

  function openPreview(template: PublicTemplate, byPointer = false) {
    openedByPointer.current = byPointer;
    setSelectedTemplate(template);
    dialogRef.current?.showModal();
  }

  const renderCard = (template: (typeof TEMPLATES)[number]) => (
<div key={template.id} className={styles.card}>
        <div className={styles.thumbnail}>
          <GalleryInvoicePreview
            layout={template.layout}
            primaryColor={brandColor || template.primary}
            secondaryColor={template.secondary}
            fontFamily={template.font}
            decorative
            data={previewData}
          />
          <button
            type="button"
            className={styles.cardHit}
            aria-label={`Preview ${template.name}`}
            onClick={(event) => openPreview(template, event.detail > 0)}
          />
          <div className={styles.cardOverlay}>
            <Link href={`/templates/${template.id}`} className={styles.overlayPrimary}>
              <span>Use This Template</span>
              <span aria-hidden="true">&#8250;</span>
            </Link>
            <button type="button" className={styles.overlaySecondary} onClick={(event) => openPreview(template, event.detail > 0)}>
              Preview
            </button>
          </div>
        </div>
        <span className={styles.meta}>
          <span className={styles.name}>{template.name}</span>
          <span className={styles.tag}>{template.color}</span>
        </span>
      </div>
  );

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
              <div className={styles.logoBox}>
              <label className={styles.logoUpload}>
                {logoUrl ? <img src={logoUrl} alt="Uploaded logo preview" /> : <span className={styles.logoPlaceholder}>Logo</span>}
                <span>{logoUrl ? "Change logo" : "Upload logo"}</span>
                <small className={styles.logoHint}>PNG, JPG or WebP · up to 5 MB</small>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogo} />
              </label>
                {logoError ? <p className={styles.logoError} role="alert">{logoError}</p> : null}
              </div>
            </div>
            <div className={styles.identityFields}>
              {([
                ["company", "Company name", "e.g. Acme Corp"], ["email", "Email address", "name@example.com"],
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
              {(["All", ...GALLERY_CATEGORIES] as const).map((value) => (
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
            style === "All" ? (
              <div className={styles.groups}>
                {GALLERY_CATEGORIES.map((category) => {
                  const group = filteredTemplates.filter((template) => template.style === category);
                  if (group.length === 0) return null;
                  return (
                    <section key={category} className={styles.group} aria-labelledby={`group-${category}`}>
                      <h2 id={`group-${category}`} className={styles.groupTitle}>{category}</h2>
                      <div className={styles.grid}>{group.map(renderCard)}</div>
                    </section>
                  );
                })}
              </div>
            ) : (
              <div className={styles.grid}>{filteredTemplates.map(renderCard)}</div>
            )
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
        data-lenis-prevent
        aria-labelledby="template-preview-title"
        onClose={() => {
          setSelectedTemplate(null);
          if (openedByPointer.current && document.activeElement instanceof HTMLElement) document.activeElement.blur();
        }}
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
                  href={`/templates/${selectedTemplate.id}`}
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
