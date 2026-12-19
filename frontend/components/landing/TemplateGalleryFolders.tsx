"use client";

import Link from "next/link";
import GlassFolder, { type ArtRecipe, type FolderFile } from "@/components/ui/glass-folder-cards";
import GalleryInvoicePreview, { type GalleryInvoiceData } from "../templates/GalleryInvoicePreview";
import { GALLERY_CATEGORIES, LISTED_GALLERY_TEMPLATES, type GalleryCategory } from "../../lib/invoice/galleryTemplates";

// Same sample invoice the /templates gallery shows, so both places render identical sheets.
const PREVIEW_DATA: GalleryInvoiceData = {
  senderName: "Northline Studio",
  senderLine: "billing@northline.example",
  senderAddress: "14 Canal Street\nLahore, Pakistan",
  logoInitial: "N",
  invoiceNumber: "INV-0042", issued: "05 Dec 2026", due: "19 Dec 2026",
  clientName: "Harbor & Pine Ltd.", clientAddress: "88 Market Road\nKarachi, Pakistan",
  items: [
    { id: "brand", description: "Brand identity design", detail: "Logo, palette, usage guide", quantity: "1", rate: "$1,200.00", amount: "$1,200.00" },
    { id: "web", description: "Website layout", detail: "5 responsive pages", quantity: "5", rate: "$240.00", amount: "$1,200.00" },
    { id: "copy", description: "Copywriting", detail: "Per page", quantity: "5", rate: "$60.00", amount: "$300.00" },
  ],
  totals: [{ label: "Subtotal", value: "$2,700.00" }, { label: "Tax (5%)", value: "$135.00" }],
  totalDue: "$2,835.00", terms: "Pay within 14 days by bank transfer.", notes: "We appreciate your business.",
};

// Brand palette: ink, charcoal, umber, bronze, sand, cream.
const PALETTE = ["#171614", "#24211e", "#38342d", "#b89b73", "#d8c7a8", "#f1ede6"];

const FOLDER_ART: Record<GalleryCategory, ArtRecipe> = {
  Classic: { style: "marble", colors: PALETTE, scale: 0.7, warp: 3.2, angle: 0.8, gloss: 0.45, veins: 0.45 },
  Modern: { style: "streak", colors: PALETTE, scale: 0.7, warp: 1.6, angle: -0.55, gloss: 0.3, veins: 0 },
  Simple: {
    style: "marble",
    colors: [PALETTE[1], PALETTE[2], PALETTE[3], PALETTE[0], PALETTE[4], PALETTE[5]],
    scale: 0.75,
    warp: 3.4,
    angle: 2.1,
    gloss: 0.45,
    veins: 0.4,
  },
  Minimalist: {
    style: "streak",
    colors: [PALETTE[5], PALETTE[4], PALETTE[3], PALETTE[2], PALETTE[4], PALETTE[5]],
    scale: 0.7,
    warp: 1.4,
    angle: 0.35,
    gloss: 0.25,
    veins: 0,
  },
};

const FOLDERS = GALLERY_CATEGORIES.map((category) => {
  const templates = LISTED_GALLERY_TEMPLATES.filter((template) => template.category === category);
  const files: FolderFile[] = templates.map((template) => ({
    name: template.name,
    meta: template.color,
    href: "/templates",
    content: (
      <GalleryInvoicePreview
        layout={template.layout}
        primaryColor={template.primary}
        secondaryColor={template.secondary}
        fontFamily={template.font}
        decorative
        data={PREVIEW_DATA}
      />
    ),
  }));
  return { category, files, meta: `${files.length} templates` };
});

export default function TemplateGalleryFolders() {
  return (
    <section
      id="template-gallery"
      aria-labelledby="template-gallery-heading"
      className="mt-[80px] w-full scroll-mt-[112px] overflow-x-clip pb-0"
    >
      <div className="mx-auto w-[var(--page-width,calc(100%-48px))]">
        <h2
          id="template-gallery-heading"
          className="mb-2 text-center text-[clamp(32px,3.6vw,48px)] font-normal leading-[1.2] text-white [font-family:var(--display)]"
        >
          Template Gallery <span className="!text-[#d6c5a7]">Showcase</span>
        </h2>
        <p className="mx-auto mb-20 max-w-[520px] text-center text-[15px] text-[#b8aea1]">
          Open a folder, pick a template and start invoicing.
        </p>
      </div>

      <div className="mx-auto grid w-[var(--page-width,calc(100%-48px))] grid-cols-1 items-end justify-items-center gap-x-6 gap-y-12 min-[700px]:grid-cols-2 min-[1200px]:grid-cols-4">
        {FOLDERS.map((folder, index) => (
          <GlassFolder
            key={folder.category}
            label={folder.category}
            meta={folder.meta}
            tone="dark"
            className="gallery-folder"
            art={FOLDER_ART[folder.category]}
            seed={index * 4 + 3}
            action="none"
            files={folder.files}
            width={300}
            appearDelay={index * 140}
          />
        ))}
      </div>

      <div className="mx-auto mt-8 flex w-[var(--page-width,calc(100%-48px))] justify-center px-6">
        <Link
          href="/templates"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[rgba(214,197,167,0.4)] bg-[#1b1917] px-6 py-2.5 text-[14px] !font-semibold !text-[#d6c5a7] !no-underline transition-colors hover:border-[#d6c5a7] hover:bg-[#24211e]"
        >
          <span>Browse all templates</span>
          <span aria-hidden="true">&#8594;</span>
        </Link>
      </div>
    </section>
  );
}
