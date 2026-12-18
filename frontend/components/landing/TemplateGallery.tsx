"use client";

import Link from "next/link";
import TemplateWall, { type WallSlide } from "@/components/ui/template-wall";
import GalleryInvoicePreview, { type GalleryInvoiceData } from "../templates/GalleryInvoicePreview";
import { LISTED_GALLERY_TEMPLATES } from "../../lib/invoice/galleryTemplates";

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

const TEMPLATE_SLIDES: WallSlide[] = LISTED_GALLERY_TEMPLATES.map((tpl) => ({
  title: tpl.name,
  content: (
    <GalleryInvoicePreview
      layout={tpl.layout}
      primaryColor={tpl.primary}
      secondaryColor={tpl.secondary}
      fontFamily={tpl.font}
      decorative
      data={PREVIEW_DATA}
    />
  ),
  href: `/templates/${tpl.id}`,
  ctaLabel: "Use template",
}));

export default function TemplateGallery() {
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
      </div>
      <div className="w-full">
        <TemplateWall
          slides={TEMPLATE_SLIDES}
          label="A4 Template Gallery"
          background="#171615"
          height="clamp(420px, 50svh, 520px)"
          drift={4}
        />
      </div>

      <div className="mx-auto mt-5 flex w-[var(--page-width,calc(100%-48px))] justify-center px-6">
        <Link
          href="/templates"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[rgba(214,197,167,0.28)] bg-[#211f1c] px-6 py-2.5 text-[14px] !font-semibold !text-[#f2ede4] !no-underline transition-colors hover:border-[#d6c5a7] hover:!text-[#d6c5a7]"
        >
          <span>Browse all templates</span>
          <span aria-hidden="true">&#8594;</span>
        </Link>
      </div>
    </section>
  );
}
