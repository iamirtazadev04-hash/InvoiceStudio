"use client";

import { useEffect, useState } from "react";
import {
  GALLERY_LAYOUTS,
  LISTED_GALLERY_TEMPLATES,
  type GalleryLayout,
} from "../../lib/invoice/galleryTemplates";
import GalleryInvoicePreview from "./GalleryInvoicePreview";
import styles from "./TemplatePickerModal.module.css";

export default function TemplatePickerModal({
  selectedId,
  onSelect,
  onClose,
}: {
  selectedId: string;
  onSelect: (templateId: string) => void;
  onClose: () => void;
}) {
  const [layout, setLayout] = useState<GalleryLayout>(
    () => GALLERY_LAYOUTS.find((entry) => selectedId.startsWith(`gallery-${entry.id}-`))?.id ?? "classic",
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="template-picker-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.header}>
          <h2 id="template-picker-title">Choose a template</h2>
          <button type="button" className={styles.close} onClick={onClose}>
            Close
          </button>
        </div>
        <div className={styles.filters} role="group" aria-label="Filter by style">
          {GALLERY_LAYOUTS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={styles.chip}
              aria-pressed={layout === entry.id}
              onClick={() => setLayout(entry.id)}
            >
              {entry.style}
            </button>
          ))}
        </div>
        <div className={styles.grid}>
          {LISTED_GALLERY_TEMPLATES.filter((template) => template.layout === layout).map((theme) => {
            const id = theme.id;
            return (
              <button
                key={id}
                type="button"
                className={styles.card}
                aria-pressed={selectedId === id}
                onClick={() => {
                  onSelect(id);
                  onClose();
                }}
              >
                <span className={styles.thumbnail}>
                  <GalleryInvoicePreview
                    layout={theme.layout}
                    primaryColor={theme.primary}
                    secondaryColor={theme.secondary}
                    fontFamily={theme.font}
                    decorative
                  />
                </span>
                <span className={styles.name}>{theme.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
