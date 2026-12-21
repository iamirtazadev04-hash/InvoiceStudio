"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import CylinderCarousel, { type CylinderItem } from "@/components/ui/3d-cylinder-carousel";
import GalleryInvoicePreview, { type GalleryInvoiceData } from "../templates/GalleryInvoicePreview";
import { GALLERY_CATEGORIES, LISTED_GALLERY_TEMPLATES } from "../../lib/invoice/galleryTemplates";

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

// Every listed template, grouped by category in gallery order.
const ITEMS: CylinderItem[] = GALLERY_CATEGORIES.flatMap((category) =>
  LISTED_GALLERY_TEMPLATES.filter((template) => template.category === category),
).map((template) => ({
  id: template.id,
  alt: template.name,
  title: template.name,
  caption: template.category,
  href: `/templates/${template.id}`,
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

export default function TemplateGallery() {
  const router = useRouter();
  return (
    <section
      id="template-gallery"
      aria-labelledby="template-gallery-heading"
      className="mt-[80px] w-full scroll-mt-[112px] overflow-x-clip pb-0"
    >
      <div className="mx-auto w-[var(--page-width,calc(100%-48px))]">
        <h2
          id="template-gallery-heading"
          className="mb-2 text-center text-[clamp(32px,3.6vw,48px)] font-normal leading-[1.2] text-[#1c1916] [font-family:var(--display)]"
        >
          Template Gallery <span className="!text-[#a8906b]">Showcase</span>
        </h2>
        <p className="mx-auto mb-0 max-w-[520px] text-center text-[15px] text-[#5c554c]">
          Open a folder, pick a template and start invoicing.
        </p>
      </div>

      <div className="-mt-16 mx-auto w-[var(--page-width,calc(100%-48px))]">
        <CylinderCarousel
          items={ITEMS}
          aspect={794 / 1123}
          interval={4}
          tilt={-6}
          gap={72}
          onSelect={(i) => router.push(ITEMS[i].href ?? "/templates")}
          className="h-[clamp(420px,34vw,540px)]"
        />
      </div>

      <div className="mx-auto mt-[124px] flex w-[var(--page-width,calc(100%-48px))] justify-center px-6">
        <Link
          href="/templates"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[rgba(28,25,22,0.22)] bg-white px-6 py-2.5 text-[14px] !font-semibold !text-[#1c1916] !no-underline transition-colors hover:border-[#a8906b] hover:!text-[#a8906b]"
        >
          <span>Browse all templates</span>
          <span aria-hidden="true">&#8594;</span>
        </Link>
      </div>
    </section>
  );
}
