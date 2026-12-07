"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import {
  isInvoiceTemplateId,
  type InvoiceTemplateId,
} from "../../lib/invoice/theme";
import GalleryInvoicePreview, {
  type GalleryLayout,
} from "./GalleryInvoicePreview";
import styles from "./PublicTemplateGallery.module.css";

const LAYOUTS = [
  { id: "classic", style: "Classic" },
  { id: "banner", style: "Modern" },
  { id: "side", style: "Simple" },
  { id: "min", style: "Minimalist" },
] as const satisfies readonly { id: GalleryLayout; style: string }[];

const THEMES = [
  { slug: "forest-green", name: "Forest Green", color: "Green", primary: "#1f5a3d", secondary: "#e6f0ea", hex: "#1f5a3d", font: 'Georgia, "Times New Roman", serif' },
  { slug: "sky-blue", name: "Sky Blue", color: "Blue", primary: "#2f7fc1", secondary: "#e8f2fa", hex: "#2f7fc1", font: 'system-ui, -apple-system, "Segoe UI", sans-serif' },
  { slug: "charcoal", name: "Charcoal", color: "Black", primary: "#262626", secondary: "#ececec", hex: "#262626", font: '"Helvetica Neue", Arial, sans-serif' },
  { slug: "royal-purple", name: "Royal Purple", color: "Purple", primary: "#5b3fa0", secondary: "#eee9f8", hex: "#5b3fa0", font: 'Georgia, "Times New Roman", serif' },
  { slug: "brick-red", name: "Brick Red", color: "Red", primary: "#b3322f", secondary: "#faeae9", hex: "#b3322f", font: 'system-ui, -apple-system, "Segoe UI", sans-serif' },
  { slug: "sand", name: "Sand", color: "Beige", primary: "#8a6a3b", secondary: "#f4eee2", hex: "#c9b48a", font: 'Georgia, "Times New Roman", serif' },
  { slug: "deep-teal", name: "Deep Teal", color: "Teal", primary: "#0f7f7a", secondary: "#e2f3f2", hex: "#0f7f7a", font: '"Helvetica Neue", Arial, sans-serif' },
  { slug: "apricot", name: "Apricot", color: "Orange", primary: "#d1601f", secondary: "#fcece0", hex: "#d1601f", font: 'system-ui, -apple-system, "Segoe UI", sans-serif' },
] as const;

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
