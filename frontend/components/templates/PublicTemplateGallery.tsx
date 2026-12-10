"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import {
  isInvoiceTemplateId,
  type InvoiceTemplateId,
} from "../../lib/invoice/theme";
import GalleryInvoicePreview from "./GalleryInvoicePreview";
import {
  GALLERY_LAYOUTS,
  GALLERY_THEMES,
  type GalleryLayout,
} from "../../lib/invoice/galleryTemplates";
import styles from "./PublicTemplateGallery.module.css";

const LAYOUTS = GALLERY_LAYOUTS;
const THEMES = GALLERY_THEMES;

type GalleryStyle = (typeof LAYOUTS)[number]["style"];
type GalleryColor = (typeof THEMES)[number]["color"];

interface PublicTemplate {
  id: InvoiceTemplateId;
  name: string;
  layout: GalleryLayout;
  style: GalleryStyle;
  color: GalleryColor;
  primary: string;
  secondary: string;
  colorHex: string;
  font: string;
}

const TEMPLATES: PublicTemplate[] = LAYOUTS.flatMap((layout) =>
  THEMES.flatMap((theme) => {
    const id = `gallery-${layout.id}-${theme.slug}`;
    if (!isInvoiceTemplateId(id)) {
      throw new Error(`Unknown invoice template: ${id}`);
    }
    return [{
      id,
      name: `${layout.style} ${theme.name}`,
      layout: layout.id,
      style: layout.style,
      color: theme.color,
      primary: theme.primary,
      secondary: theme.secondary,
      colorHex: theme.hex,
      font: theme.font,
    }];
  }),
);

export default function PublicTemplateGallery() {
  const [style, setStyle] = useState<"All" | GalleryStyle>("All");
  const [color, setColor] = useState<"All" | GalleryColor>("All");
  const [selectedTemplate, setSelectedTemplate] = useState<PublicTemplate | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const filteredTemplates = useMemo(
    () => TEMPLATES.filter((template) =>
      (style === "All" || template.style === style)
      && (color === "All" || template.color === color),
    ),
    [style, color],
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
            <div className={styles.filterRow} role="group" aria-label="Filter by color">
              <span className={styles.label}>Color</span>
              {(["All", ...THEMES.map((theme) => theme.color)] as const).map((value) => {
                const theme = THEMES.find((entry) => entry.color === value);
                return (
                  <button
                    key={value}
                    type="button"
                    className={styles.chip}
                    aria-pressed={color === value}
                    onClick={() => setColor(value)}
                  >
                    {theme ? <span className={styles.dot} style={{ backgroundColor: theme.hex }} aria-hidden="true" /> : null}
                    {value}
                  </button>
                );
              })}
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
                      primaryColor={template.primary}
                      secondaryColor={template.secondary}
                      fontFamily={template.font}
                      decorative
                    />
                  </div>
                  <span className={styles.meta}>
                    <span className={styles.name}>{template.name}</span>
                    <span className={styles.tag}>{template.style}, {template.color}</span>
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
                  href={`/create?template=${selectedTemplate.id}`}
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
                primaryColor={selectedTemplate.primary}
                secondaryColor={selectedTemplate.secondary}
                fontFamily={selectedTemplate.font}
              />
            </div>
          </div>
        ) : null}
      </dialog>
    </main>
  );
}
