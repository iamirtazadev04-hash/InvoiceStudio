import Link from "next/link";
import TemplateWall, { type WallSlide } from "@/components/ui/template-wall";
import { SHOWCASE_TEMPLATES } from "../templates/a4TemplateMeta";

const TEMPLATE_SLIDES: WallSlide[] = SHOWCASE_TEMPLATES.map((tpl) => ({
  title: tpl.name,
  image: `/templates/a4/${tpl.id}.png`,
  alt: `${tpl.name} A4 invoice template preview`,
  href: "/signup",
  ctaLabel: "Use template",
}));

// The wall loops around a cylinder; with only six templates the seam would show on wide screens, so the list
// is tripled to keep the join beyond the dissolving edge.
const LOOPED_SLIDES: WallSlide[] = [...TEMPLATE_SLIDES, ...TEMPLATE_SLIDES, ...TEMPLATE_SLIDES];

export default function TemplateGallery() {
  return (
    <section
      id="template-gallery"
      aria-labelledby="template-gallery-heading"
      className="mt-[80px] w-full scroll-mt-[112px] overflow-x-clip pb-6"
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
          slides={LOOPED_SLIDES}
          label="A4 Template Gallery"
          background="#171615"
          height="clamp(480px, 58svh, 600px)"
          drift={4}
        />
      </div>

      <div className="mx-auto mt-1 flex w-[var(--page-width,calc(100%-48px))] justify-center px-6">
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
